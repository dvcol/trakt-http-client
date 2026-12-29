import type { Fixture } from './fixture.ts';
import { setImmediate } from 'node:timers/promises';
import { describe, expect, it, onTestFinished } from 'vitest';
import { refreshTraktGrant } from '../../src/index.ts';
import { captured, fixture, GRANT } from './fixture.ts';

const EXPIRED = { ...GRANT, access_token: 'expired', refresh_token: 'old' };
const SIGNED_OUT = { message: 'session_changed' };

/** Let the caller choose when the provider completes the next OAuth request. */
function hold(request: Fixture['request']): PromiseWithResolvers<Response> {
  const pending = Promise.withResolvers<Response>();
  onTestFinished(() => {
    pending.resolve(new Response(undefined, { status: 204 }));
  });
  request.mockReturnValueOnce(pending.promise);
  return pending;
}

/** Pause the first provider response for a signed-in account. */
async function signedIn(): Promise<Fixture & { pending: PromiseWithResolvers<Response> }> {
  const account = fixture();
  await account.save(EXPIRED);
  return { ...account, pending: hold(account.request) };
}

/** Start the browser exchange through the same public callback path as the application. */
async function exchange(client: Fixture['client']): Promise<void> {
  const state = new URL(client.oauth.authorize()).searchParams.get('state');
  if (state === null) throw new Error('Expected authorization state');
  await client.oauth.exchange('code', state);
}

/** Let the provider start, then sign out while its response is still pending. */
async function signOut(client: Fixture['client']): Promise<void> {
  await setImmediate();
  await client.oauth.revoke();
}

/** Exercise one read and one write through the same sign-out path. */
async function start(client: Fixture['client'], action: string): Promise<unknown> {
  if (action === 'search') return client.search.query('movie', { query: 'Tide' });
  return client.notes.delete('17', { signal: new AbortController().signal });
}

/** Supply a response after sign-out and observe the stream once Fetch has handled it. */
async function lateResponse(pending: PromiseWithResolvers<Response>, action: string): Promise<Response> {
  const late = new Response('[]', { status: action === 'search' ? 429 : 401 });
  pending.resolve(late);
  await setImmediate();
  return late;
}

it.each(['search', 'delete'])('cancels a pending %s on sign-out without replaying it', async (action) => {
  expect.assertions(4);
  const { client, request, pending } = await signedIn();
  request.mockResolvedValueOnce(new Response(undefined, { status: 204 }));
  const call = start(client, action);
  await signOut(client);
  await expect(Promise.race([call, setImmediate()])).rejects.toThrow('session_changed');
  expect(request.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  const late = await lateResponse(pending, action);
  expect(late.bodyUsed).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
});

describe('single-use refresh tokens', () => {
  it('lets the host stop an in-flight rotation even when the provider ignores cancellation', async () => {
    expect.assertions(2);
    const { request, options } = fixture();
    const response = hold(request);
    const controller = new AbortController();
    const result = refreshTraktGrant({ ...options, refreshToken: 'old', signal: controller.signal });
    await setImmediate();
    expect(request).toHaveBeenCalledTimes(1);
    controller.abort();
    await expect(Promise.race([result, setImmediate()])).rejects.toMatchObject({ name: 'AbortError' });
    response.resolve(Response.json(GRANT));
  });

  it('joins a pending manual rotation when an API read receives 401', async () => {
    expect.assertions(3);
    const { client, request, pending } = await signedIn();
    request.mockResolvedValueOnce(new Response(undefined, { status: 401 })).mockResolvedValueOnce(Response.json([]));
    const result = Promise.all([client.oauth.refresh(), client.movies.trending()]);
    // Drain both response handlers before allowing the pending refresh to complete.
    await setImmediate();
    pending.resolve(Response.json(GRANT));
    await expect(result).resolves.toMatchObject([undefined, { data: [] }]);
    expect(request).toHaveBeenCalledTimes(3);
    expect(captured(request, 2).headers.get('Authorization')).toBe('Bearer fresh');
  });

  it('lets a cancelled caller leave another rotation subscriber intact', async () => {
    expect.assertions(3);
    const { client, request, pending } = await signedIn();
    const controller = new AbortController();
    const first = client.oauth.refresh(controller.signal);
    const second = client.oauth.refresh();
    controller.abort();
    pending.resolve(Response.json(GRANT));
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    await expect(second).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledOnce();
  });
});

/** A slow credential store exposes whether sign-out can overtake an accepted login. */
function delayedStore(): Fixture & { started: Promise<boolean>; finish: () => void } {
  const started = Promise.withResolvers<boolean>();
  const writing = Promise.withResolvers<boolean>();
  onTestFinished(() => {
    writing.resolve(true);
  });
  const account = fixture(async (): Promise<void> => {
    started.resolve(true);
    await writing.promise;
  });
  account.request.mockResolvedValueOnce(Response.json(GRANT)).mockResolvedValueOnce(new Response(undefined, { status: 204 }));
  return {
    ...account,
    started: started.promise,
    finish: (): void => {
      writing.resolve(true);
    },
  };
}

it('lets an in-flight store write finish before revoking its grant', async () => {
  expect.assertions(2);
  const { client, request, clear, started, finish } = delayedStore();
  const login = exchange(client);
  await started;
  const logout = client.oauth.revoke();
  expect(request).toHaveBeenCalledOnce();
  finish();
  await Promise.all([login, logout]);
  expect(clear).toHaveBeenCalledOnce();
});

describe('logout', () => {
  it('prevents a new refresh from rotating a grant being revoked', async () => {
    expect.assertions(3);
    const { client, request, pending, clear } = await signedIn();
    request.mockResolvedValueOnce(Response.json(GRANT));
    const logout = client.oauth.revoke();
    await expect(client.oauth.refresh()).rejects.toMatchObject(SIGNED_OUT);
    pending.resolve(new Response(undefined, { status: 204 }));
    await logout;
    expect(clear).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledOnce();
  });

  it('discards an old refresh response even after revocation completes', async () => {
    expect.assertions(3);
    const { client, request, pending, save, clear } = await signedIn();
    request.mockResolvedValueOnce(new Response(undefined, { status: 204 }));
    const refresh = client.oauth.refresh();
    await client.oauth.revoke();
    pending.resolve(Response.json(GRANT));
    await expect(refresh).rejects.toMatchObject(SIGNED_OUT);
    expect(save).toHaveBeenCalledOnce();
    expect(clear).toHaveBeenCalledOnce();
  });

  it('discards a late browser grant and allows a new sign-in', async () => {
    expect.assertions(2);
    const { client, request, save } = fixture();
    const pending = hold(request);
    const login = exchange(client);
    await client.oauth.revoke();
    pending.resolve(Response.json(EXPIRED));
    await expect(login).rejects.toMatchObject(SIGNED_OUT);
    request.mockResolvedValueOnce(Response.json(GRANT));
    await exchange(client);
    expect(save).toHaveBeenCalledExactlyOnceWith(GRANT);
  });
});
