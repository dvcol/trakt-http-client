import type { OAuthOptions } from './oauth.ts';
import type { ApiHistoryListParams, apiHistoryListResponseSuccess, apiHistoryRemoveResponseSuccess } from './generated/api.ts';

import { createClient } from './generated/api.ts';
import { OAuth } from './oauth.ts';
import { limitRequests, RateLimit } from './rate.ts';
import { GrantSession } from './session.ts';
import { decode, exactRequests, validateSelection } from './identifiers.ts';
import { uniquePlays } from './viewings.ts';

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
  remove: (ids: readonly string[], signal?: AbortSignal) => Promise<apiHistoryRemoveResponseSuccess>;
}

interface Trakt extends Omit<Endpoints, 'oauth' | 'history'> {
  oauth: OAuth;
  history: History;
}

/** Use one account-scoped instance across callers to share rate control and credential rotation. */
function createTrakt(options: TraktOptions): Trakt {
  const session = new GrantSession(options);
  const oauth = new OAuth(options, session);
  const request = limitRequests(options.limits ?? new RateLimit(), options.fetch ?? globalThis.fetch);
  const api = createClient({
    fetch: exactRequests(request),
    baseUrl: 'https://api.trakt.tv',
    headers: { 'trakt-api-key': options.clientId, 'trakt-api-version': '2', 'Content-Type': 'application/json' },
    session: {
      getSignal: (): AbortSignal => session.signal(),
      getToken: (): string | undefined => options.current()?.access_token,
      refresh: async (): Promise<void> => oauth.refresh(),
    },
    decode,
  });

  /** Restrict removal to explicit viewing IDs so a title cannot accidentally remove every rewatch. */
  async function remove(ids: readonly string[], signal?: AbortSignal): Promise<apiHistoryRemoveResponseSuccess> {
    validateSelection(ids);
    return api.history.remove({ ids: [...ids] }, signal ? { signal } : undefined);
  }

  /** Collapse repeated rows while keeping distinct viewings of the same title. */
  async function list({ type, id }: Target, params?: ApiHistoryListParams, signal?: AbortSignal): Promise<apiHistoryListResponseSuccess> {
    const page = await api.history.list(type, id, params, signal ? { signal } : undefined);
    return { ...page, data: uniquePlays(page.data) };
  }

  return { ...api, oauth, history: { ...api.history, list, remove } };
}

export { createTrakt };
export { HttpError } from '@dvcol/open-api-fetch-client';
export { OAuthError } from './error.ts';
export { RateLimit } from './rate.ts';
export type { Trakt, TraktOptions };
export type { ApiOauthToken200 as TraktGrant } from './generated/api.ts';
