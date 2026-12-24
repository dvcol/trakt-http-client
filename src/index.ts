import type { OAuthOptions } from './oauth.ts';
import type {
  ApiEpisodesSummaryParams,
  apiEpisodesSummaryResponseSuccess,
  ApiSeasonsSummaryParams,
  apiSeasonsSummaryResponseSuccess,
  ApiSeasonsEpisodesParams,
  apiSeasonsEpisodesResponseSuccess,
  ApiHistoryListParams,
  apiHistoryListResponseSuccess,
  apiHistoryRemoveResponseSuccess,
} from './generated/api.ts';

import { createClient } from './generated/api.ts';
import { OAuth } from './oauth.ts';
import { limitRequests, RateLimit } from './rate.ts';
import { GrantSession } from './session.ts';
import { decode, removalBody, uniquePlays } from './viewings.ts';

interface TraktOptions extends OAuthOptions {
  limits?: RateLimit;
}

type Endpoints = ReturnType<typeof createClient>;

interface Target {
  type: string;
  id: string;
}

/** The API routes by the parent show and the season number, including zero for specials. */
interface SeasonTarget {
  showId: string;
  season: number;
}

interface EpisodeTarget extends SeasonTarget {
  episode: number;
}

interface Trakt extends Pick<Endpoints, 'movies' | 'search' | 'shows'> {
  seasons: {
    summary: (target: SeasonTarget, params?: ApiSeasonsSummaryParams, init?: RequestInit) => Promise<apiSeasonsSummaryResponseSuccess>;
    episodes: (target: SeasonTarget, params?: ApiSeasonsEpisodesParams, init?: RequestInit) => Promise<apiSeasonsEpisodesResponseSuccess>;
  };
  episodes: {
    summary: (target: EpisodeTarget, params?: ApiEpisodesSummaryParams, init?: RequestInit) => Promise<apiEpisodesSummaryResponseSuccess>;
  };
  oauth: OAuth;
  history: {
    list: (target: Target, params?: ApiHistoryListParams, signal?: AbortSignal) => Promise<apiHistoryListResponseSuccess>;
    add: Endpoints['history']['add'];
    remove: (ids: readonly string[], signal?: AbortSignal) => Promise<apiHistoryRemoveResponseSuccess>;
  };
}

/** Use one account-scoped instance across callers to share rate control and credential rotation. */
function createTrakt(options: TraktOptions): Trakt {
  const session = new GrantSession(options);
  const oauth = new OAuth(options, session);
  const request = limitRequests(options.limits ?? new RateLimit(), options.fetch ?? globalThis.fetch);
  const transport = {
    baseUrl: 'https://api.trakt.tv',
    headers: { 'trakt-api-key': options.clientId, 'trakt-api-version': '2', 'Content-Type': 'application/json' },
    session: { getToken: (): string | undefined => options.current()?.access_token, refresh: async (): Promise<void> => oauth.refresh() },
    decode,
  };
  const { movies, history, search, shows, seasons, episodes } = createClient({ ...transport, fetch: request });

  /** Keep the original account signal through rate waits, credential refresh and any read replay. */
  function scoped(init?: RequestInit): RequestInit {
    return { ...init, signal: session.signal(init?.signal ?? undefined) };
  }

  /** Only the typed history removal body needs unquoted int64 tokens. */
  async function remove(ids: readonly string[], signal?: AbortSignal): Promise<apiHistoryRemoveResponseSuccess> {
    const body = removalBody(ids);
    const exact = createClient({ ...transport, fetch: async (input, init): Promise<Response> => request(input, { ...init, body }) });
    return exact.history.remove({ ids: [...ids] }, { signal: session.signal(signal) });
  }

  async function list({ type, id }: Target, params?: ApiHistoryListParams, signal?: AbortSignal): Promise<apiHistoryListResponseSuccess> {
    const page = await history.list(type, id, params, { signal: session.signal(signal) });
    return { ...page, data: uniquePlays(page.data) };
  }

  return {
    movies: {
      summary: async (id, params, init) => movies.summary(id, params, scoped(init)),
      trending: async (params, init) => movies.trending(params, scoped(init)),
    },
    search: { query: async (type, params, init) => search.query(type, params, scoped(init)) },
    shows: {
      summary: async (id, params, init) => shows.summary(id, params, scoped(init)),
      seasons: async (id, params, init) => shows.seasons(id, params, scoped(init)),
    },
    seasons: {
      summary: async ({ showId, season }, params, init) => seasons.summary(showId, season, params, scoped(init)),
      episodes: async ({ showId, season }, params, init) => seasons.episodes(showId, season, params, scoped(init)),
    },
    episodes: { summary: async ({ showId, season, episode }, params, init) => episodes.summary(showId, season, episode, params, scoped(init)) },
    oauth,
    history: { add: async (body, init) => history.add(body, scoped(init)), list, remove },
  };
}

export { createTrakt };
export { HttpError } from '@dvcol/open-api-fetch-client';
export { OAuthError } from './error.ts';
export { RateLimit } from './rate.ts';
export type { EpisodeTarget, SeasonTarget, Trakt, TraktOptions };
export type { ApiOauthToken200 as TraktGrant } from './generated/api.ts';
