import type { Mock } from 'vitest';
import type { Trakt, OAuthAttempt, OAuthAttemptStore, TraktOptions } from '../../src/index.ts';
import { expect, it, vi } from 'vitest';
import { createTrakt, createTraktApi } from '../../src/index.ts';
import { captured, fixture, GRANT } from './fixture.ts';

/** Use a consumer-owned slot, including a copy boundary like browser storage. */
function storage(): OAuthAttemptStore {
  let saved: OAuthAttempt | undefined;
  return {
    save(attempt): undefined {
      saved = structuredClone(attempt);
    },
    consume(state): OAuthAttempt | undefined {
      const current = saved?.state === state ? saved : undefined;
      if (current) saved = undefined;
      return current;
    },
    clear(): undefined {
      saved = undefined;
    },
  };
}

function begin(options: TraktOptions): string {
  const url = new URL(createTrakt(options).oauth.authorize());
  return url.searchParams.get('state') ?? '';
}

it('restores a browser attempt in a new client and consumes it before the request', async () => {
  expect.assertions(3);
  const { options, request, save } = fixture();
  const shared = { ...options, attempts: storage() };
  const state = begin(shared);
  request.mockResolvedValueOnce(Response.json(GRANT));
  const first = createTrakt(shared).oauth.exchange('code', state);
  await expect(createTrakt(shared).oauth.exchange('code', state)).rejects.toThrow('invalid_callback');
  await first;
  expect(request).toHaveBeenCalledOnce();
  expect(save).toHaveBeenCalledExactlyOnceWith(GRANT);
});

it.each([
  { clientId: 'other' },
  { redirectUri: 'https://other.invalid' },
  { verifier: 'malformed' },
  { state: 'bad' },
  { createdAt: 0 },
  { createdAt: Number.MAX_SAFE_INTEGER },
])('rejects invalid persisted state %j before exchange', async (change) => {
  expect.assertions(2);
  const { options, request } = fixture();
  const attempts = storage();
  const state = begin({ ...options, attempts });
  const { consume } = attempts;
  attempts.consume = (key): OAuthAttempt => {
    const attempt = consume(key);
    if (!attempt) throw new Error('Missing fixture');
    return { ...attempt, ...change };
  };
  await expect(createTrakt({ ...options, attempts }).oauth.exchange('code', state)).rejects.toThrow('invalid_callback');
  expect(request).not.toHaveBeenCalled();
});

it('replaces older attempts and clears pending callbacks on sign-out', async () => {
  expect.assertions(3);
  const { options, request } = fixture();
  const shared = { ...options, attempts: storage() };
  const older = begin(shared);
  const newer = begin(shared);
  await expect(createTrakt(shared).oauth.exchange('code', older)).rejects.toThrow('invalid_callback');
  await createTrakt(shared).oauth.revoke();
  await expect(createTrakt(shared).oauth.exchange('code', newer)).rejects.toThrow('invalid_callback');
  expect(request).not.toHaveBeenCalled();
});

it('invalidates an earlier callback even when saving its replacement fails', async () => {
  expect.assertions(3);
  const { options, request } = fixture();
  const attempts = storage();
  const shared = { ...options, attempts };
  const state = begin(shared);
  attempts.save = (): never => {
    throw new Error('Storage unavailable');
  };
  expect(() => begin(shared)).toThrow('Storage unavailable');
  await expect(createTrakt(shared).oauth.exchange('code', state)).rejects.toThrow('invalid_callback');
  expect(request).not.toHaveBeenCalled();
});

it('still revokes a saved grant when attempt storage is unavailable', async () => {
  expect.assertions(2);
  const { options, request, save, clear } = fixture();
  await save(GRANT);
  request.mockResolvedValueOnce(new Response());
  const attempts = storage();
  attempts.clear = (): never => {
    throw new Error('Storage unavailable');
  };
  await expect(createTrakt({ ...options, attempts }).oauth.revoke()).rejects.toThrow('Storage unavailable');
  expect(clear).toHaveBeenCalledOnce();
});

it('stays in memory unless the caller supplies a store', async () => {
  expect.assertions(2);
  const { options, request } = fixture();
  const state = begin(options);
  await expect(createTrakt(options).oauth.exchange('code', state)).rejects.toThrow('invalid_callback');
  expect(request).not.toHaveBeenCalled();
});

it('honors inherited credentials and transport without copying unrelated options', async () => {
  expect.assertions(3);
  const { options, request } = fixture();
  class Application {
    readonly #options = options;
    readonly #request = request;
    public get clientId(): string {
      return this.#options.clientId;
    }
    public get fetch(): typeof fetch {
      return this.#request;
    }
    public readonly redirectUri = options.redirectUri;
    public readonly current = options.current;
    public readonly save = options.save;
    public readonly clear = options.clear;
    public readonly decode = vi.fn().mockRejectedValue(new Error('Unexpected decoder'));
  }
  request.mockResolvedValueOnce(Response.json([]));
  using fallback = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected global fetch'));
  const result = await createTrakt(new Application()).sync.historyAll();
  expect(fallback).not.toHaveBeenCalled();
  expect(result.data).toStrictEqual([]);
  expect(captured(request, 0).headers.get('trakt-api-key')).toBe('app');
});

function managed(): { request: Mock<typeof fetch>; owner: AbortController; refresh: Mock<() => Promise<void>>; api: Omit<Trakt, 'oauth'> } {
  const { request } = fixture();
  const owner = new AbortController();
  const tokens = ['first', 'second'];
  const refresh = vi.fn<() => Promise<void>>().mockReturnValue(Promise.resolve());
  const getToken = (): string | undefined => tokens[refresh.mock.calls.length];
  const api = createTraktApi({ clientId: 'app', fetch: request, session: { getToken, getSignal: () => owner.signal, refresh } });
  return { request, owner, refresh, api };
}

it('uses the host rotation and account lifetime without exposing OAuth methods', async () => {
  expect.assertions(4);
  const { request, owner, refresh, api } = managed();
  request.mockResolvedValueOnce(new Response(undefined, { status: 401 })).mockResolvedValueOnce(Response.json([]));
  await api.sync.watchlistAll();
  expect(api).not.toHaveProperty('oauth');
  expect(refresh).toHaveBeenCalledOnce();
  expect(captured(request, 1).headers.get('Authorization')).toBe('Bearer second');
  owner.abort();
  await expect(api.sync.watchlistAll()).rejects.toMatchObject({ name: 'AbortError' });
});
