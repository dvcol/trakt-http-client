import type { Session } from '@dvcol/open-api-fetch-client';
import type { HistoryTitles } from './viewings.ts';
import type { OAuthOptions } from './oauth.ts';
import type { ApiHistoryListParams, apiHistoryListResponseSuccess, apiHistoryRemoveResponseSuccess } from './generated/api.ts';

import type { Watched } from './watched.ts';
import { watched } from './watched.ts';
import { createClient } from './generated/api.ts';
import { OAuth } from './oauth.ts';
import { limitRequests, RateLimit } from './rate.ts';
import { GrantSession } from './session.ts';
import { decode, exactRequests, validateSelection } from './identifiers.ts';
import { uniquePlays, TITLE_SELECTION } from './viewings.ts';

interface TraktOptions extends OAuthOptions {
  limits?: RateLimit;
}

type Endpoints = ReturnType<typeof createClient>;

interface Target {
  type: string;
  id: string;
}

interface History extends Omit<Endpoints['history'], 'list' | 'remove'> {
  list: (target: Target, params?: ApiHistoryListParams, signal?: AbortSignal) => Promise<apiHistoryListResponseSuccess>;
  /** Remove all plays of each title, including all episodes when selecting a show. */
  removeTitles: (selection: HistoryTitles, signal?: AbortSignal) => Promise<apiHistoryRemoveResponseSuccess>;
  remove: History['removePlays'];
  removePlays: (ids: readonly string[], signal?: AbortSignal) => Promise<apiHistoryRemoveResponseSuccess>;
}

interface Trakt extends Omit<Endpoints, 'oauth' | 'history'> {
  oauth: OAuth;
  history: History;
  users: Endpoints['users'] & Watched;
}

interface TraktApiOptions extends Pick<TraktOptions, 'clientId' | 'fetch' | 'limits'> {
  session: Required<Session>;
  decode?: (response: Response) => Promise<unknown>;
}

/** A host that coordinates credentials across windows supplies the session. Keep OAuth off this data-only client. */
function createTraktApi(options: TraktApiOptions): Omit<Trakt, 'oauth'> {
  const request = limitRequests(options.limits ?? new RateLimit(), options.fetch ?? globalThis.fetch);
  const { oauth: _oauth, ...api } = createClient({
    fetch: exactRequests(request),
    baseUrl: 'https://api.trakt.tv',
    headers: { 'trakt-api-key': options.clientId, 'trakt-api-version': '2', 'Content-Type': 'application/json' },
    session: options.session,
    decode: options.decode ?? decode,
  });

  /** Restrict removal to explicit viewing IDs so a title cannot accidentally remove every rewatch. */
  async function removePlays(ids: readonly string[], signal?: AbortSignal): Promise<apiHistoryRemoveResponseSuccess> {
    validateSelection(ids);
    return api.history.remove({ ids: [...ids] }, signal ? { signal } : undefined);
  }

  async function removeTitles(selection: HistoryTitles, signal?: AbortSignal): Promise<apiHistoryRemoveResponseSuccess> {
    return api.history.remove(TITLE_SELECTION.parse(selection), signal ? { signal } : undefined);
  }

  /** Collapse repeated rows while keeping distinct viewings of the same title. */
  async function list({ type, id }: Target, params?: ApiHistoryListParams, signal?: AbortSignal): Promise<apiHistoryListResponseSuccess> {
    const page = await api.history.list(type, id, params, signal ? { signal } : undefined);
    return { ...page, data: uniquePlays(page.data) };
  }

  return {
    ...api,
    users: { ...api.users, ...watched(api.users) },
    history: { ...api.history, list, remove: removePlays, removePlays, removeTitles },
  };
}

/** Use one account-scoped instance across callers to share rate control and credential rotation. */
function createTrakt(options: TraktOptions): Trakt {
  const session = new GrantSession(options);
  const oauth = new OAuth(options, session);
  const api = createTraktApi({
    clientId: options.clientId,
    fetch: options.fetch ?? globalThis.fetch,
    limits: options.limits ?? new RateLimit(),
    session: {
      getSignal: (): AbortSignal => session.signal(),
      getToken: (): string | undefined => options.current()?.access_token,
      refresh: async (): Promise<void> => oauth.refresh(),
    },
  });
  return { ...api, oauth };
}

export { createTrakt, createTraktApi };
export { refreshTraktGrant } from './oauth.ts';
export type { RefreshOptions, TraktRenewal } from './oauth.ts';
export { HttpError } from '@dvcol/open-api-fetch-client';
export { OAuthError } from './error.ts';
export { RateLimit } from './rate.ts';
export type { Trakt, TraktOptions, TraktApiOptions };
export type { OAuthAttempt, OAuthAttemptStore } from './authorization.ts';
export type { HistoryTitles } from './viewings.ts';
export type { ApiOauthToken200 as TraktGrant } from './generated/api.ts';
