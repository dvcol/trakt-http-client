import type { Fixture } from './fixture.ts';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { refreshTraktGrant } from '../../src/index.ts';
import { captured, fixture, GRANT, REDIRECT } from './fixture.ts';

const DEVICE = {
  device_code: 'device',
  user_code: 'display',
  verification_url: 'https://trakt.tv/activate',
  interval: 0.001,
  expires_in: 60,
};
const EXPIRED = { ...GRANT, access_token: 'expired', refresh_token: 'old' };
const REFRESH = { clientId: 'app', redirectUri: REDIRECT, refreshToken: 'old' };
const VERIFIER = z.object({ code_verifier: z.string().min(43) });

describe('browser sign-in', () => {
  it('creates a new state and S256 challenge for the configured callback', () => {
    expect.assertions(3);
    const { client } = fixture();
    const url = new URL(client.oauth.authorize());
    const next = new URL(client.oauth.authorize());
    expect(url.origin + url.pathname).toBe('https://auth.trakt.tv/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'app',
      redirect_uri: REDIRECT,
      code_challenge_method: 'S256',
      response_type: 'code',
    });
    expect(url.searchParams.get('state')).not.toBe(next.searchParams.get('state'));
  });

  it('consumes state once and rejects mismatched callbacks before sending credentials', async () => {
    expect.assertions(4);
    const { client, request, save } = fixture();
    const state = new URL(client.oauth.authorize()).searchParams.get('state') ?? '';
    request.mockResolvedValueOnce(Response.json(GRANT));
    await expect(client.oauth.exchange('code', 'other')).rejects.toThrow('invalid_callback');
    await client.oauth.exchange('code', state);
    await expect(client.oauth.exchange('code', state)).rejects.toThrow('invalid_callback');
    expect(request).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledExactlyOnceWith(GRANT);
  });

  it('exchanges the original verifier at the OAuth origin and saves the returned grant', async () => {
    expect.assertions(3);
    const { client, request } = fixture();
    const url = new URL(client.oauth.authorize());
    request.mockResolvedValueOnce(Response.json(GRANT));
    await client.oauth.exchange('code', url.searchParams.get('state') ?? '');
    const { body, url: target } = captured(request, 0);
    const { code_verifier: verifier } = VERIFIER.parse(JSON.parse(body));
    expect(target).toBe('https://auth.trakt.tv/oauth/token');
    expect(JSON.parse(body)).toStrictEqual({
      code: 'code',
      client_id: 'app',
      redirect_uri: REDIRECT,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    });
    expect(createHash('sha256').update(verifier).digest('base64url')).toBe(url.searchParams.get('code_challenge'));
  });
});

/** Hold the refresh until both rejected reads join it. */
function queueRefresh(request: Fixture['request']): { started: Promise<boolean>; pending: PromiseWithResolvers<Response> } {
  const started = Promise.withResolvers<boolean>();
  const pending = Promise.withResolvers<Response>();
  request
    .mockResolvedValueOnce(new Response(undefined, { status: 401 }))
    .mockResolvedValueOnce(new Response(undefined, { status: 401 }))
    .mockImplementationOnce(async () => {
      started.resolve(true);
      return pending.promise;
    })
    .mockResolvedValueOnce(Response.json({ title: 'Movie' }));
  return { started: started.promise, pending };
}

async function interruptRead({ request, client, save }: Fixture): Promise<void> {
  await save(EXPIRED);
  const controller = new AbortController();
  const { started, pending } = queueRefresh(request);
  const first = client.movies.trending({}, { signal: controller.signal });
  const second = client.movies.summary('movie');
  await started;
  controller.abort();
  await expect(first).rejects.toMatchObject({ name: 'AbortError' });
  pending.resolve(Response.json(GRANT));
  await expect(second).resolves.toMatchObject({ data: { title: 'Movie' } });
}

describe('host-managed renewal', () => {
  it('exchanges once without an account store and returns only the rotated grant', async () => {
    expect.assertions(6);
    const { request } = fixture();
    request.mockResolvedValueOnce(Response.json({ ...GRANT, extra: 'unrelated' }));
    await expect(refreshTraktGrant({ ...REFRESH, fetch: request })).resolves.toStrictEqual(GRANT);
    expect(request).toHaveBeenCalledTimes(1);
    const { url, headers, body } = captured(request, 0);
    expect(url).toBe('https://auth.trakt.tv/oauth/token');
    expect(request.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(headers.has('Authorization')).toBe(false);
    expect(JSON.parse(body)).toStrictEqual({ client_id: 'app', grant_type: 'refresh_token', refresh_token: 'old', redirect_uri: REDIRECT });
  });

  it('keeps the replacement pair without inventing scope or type while managed refresh requires a complete grant', async () => {
    expect.assertions(3);
    const { client, request, save } = fixture();
    const { access_token, refresh_token, created_at, expires_in } = GRANT;
    const pair = { access_token, refresh_token, created_at, expires_in };
    request.mockResolvedValueOnce(Response.json(pair)).mockResolvedValueOnce(Response.json(pair));
    await expect(refreshTraktGrant({ ...REFRESH, fetch: request })).resolves.toStrictEqual(pair);
    await save(EXPIRED);
    await expect(client.oauth.refresh()).rejects.toMatchObject({ message: 'invalid_token_response' });
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('host-managed renewal failures', () => {
  it.each([{ access_token: ' ' }, { refresh_token: '' }, { created_at: 0 }, { expires_in: 0.5 }])(
    'rejects malformed replacement data %o',
    async (changes) => {
      expect.assertions(2);
      const { request } = fixture();
      request.mockResolvedValueOnce(Response.json({ ...GRANT, ...changes }));
      await expect(refreshTraktGrant({ ...REFRESH, fetch: request })).rejects.toMatchObject({ message: 'invalid_token_response', status: 200 });
      expect(request).toHaveBeenCalledTimes(1);
    },
  );

  it.each([204, 205])('preserves the provider status for an empty %i response', async (status) => {
    expect.assertions(1);
    const { request } = fixture();
    request.mockResolvedValueOnce(new Response(undefined, { status }));
    await expect(refreshTraktGrant({ ...REFRESH, fetch: request })).rejects.toMatchObject({ message: 'invalid_token_response', status });
  });

  it('reports the provider code without retrying a rejected exchange or exposing its description', async () => {
    expect.assertions(2);
    const { request } = fixture();
    request.mockResolvedValueOnce(Response.json({ error: 'invalid_grant', error_description: 'private' }, { status: 400 }));
    await expect(refreshTraktGrant({ ...REFRESH, fetch: request })).rejects.toMatchObject({
      name: 'OAuthError',
      message: 'invalid_grant',
      status: 400,
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('stops cancelled or invalid exchanges before dispatch', async () => {
    expect.assertions(3);
    const { request } = fixture();
    const application = { ...REFRESH, fetch: request };
    await expect(refreshTraktGrant({ ...application, signal: AbortSignal.abort() })).rejects.toMatchObject({ name: 'AbortError' });
    await expect(refreshTraktGrant({ ...application, refreshToken: ' ' })).rejects.toMatchObject({ message: 'invalid_request' });
    expect(request).not.toHaveBeenCalled();
  });
});

describe('account rotation', () => {
  it('shares one rotation across expired reads and lets one waiter leave', async () => {
    expect.assertions(7);
    const account = fixture();
    await interruptRead(account);
    expect(account.request).toHaveBeenCalledTimes(4);
    const { url, headers, body } = captured(account.request, 2);
    expect(url).toBe('https://auth.trakt.tv/oauth/token');
    expect(headers.has('Authorization')).toBe(false);
    expect(JSON.parse(body)).toStrictEqual({ client_id: 'app', grant_type: 'refresh_token', refresh_token: 'old', redirect_uri: REDIRECT });
    expect(captured(account.request, 3).headers.get('Authorization')).toBe('Bearer fresh');
  });

  it('rejects a malformed token lifetime before replacing a stored grant', async () => {
    expect.assertions(2);
    const { client, request, save } = fixture();
    await save(EXPIRED);
    request.mockResolvedValueOnce(Response.json({ ...GRANT, expires_in: 0.5 }));
    await expect(client.oauth.refresh()).rejects.toMatchObject({ message: 'invalid_token_response' });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('keeps failure details private and never saves an invalid grant', async () => {
    expect.assertions(3);
    const { client, request, save, clear } = fixture();
    await save(EXPIRED);
    request.mockResolvedValueOnce(Response.json({ error: 'invalid_grant', error_description: 'private token' }, { status: 400 }));
    await expect(client.oauth.refresh()).rejects.toMatchObject({ name: 'OAuthError', message: 'invalid_grant', status: 400 });
    expect(save).toHaveBeenCalledTimes(1);
    expect(clear).not.toHaveBeenCalled();
  });

  it('clears the session after revocation', async () => {
    expect.assertions(3);
    const { client, request, save, clear } = fixture();
    await save(EXPIRED);
    request.mockResolvedValueOnce(new Response(undefined, { status: 204 }));
    await client.oauth.revoke();
    expect(captured(request, 0).url).toBe('https://auth.trakt.tv/oauth/revoke');
    expect(JSON.parse(captured(request, 0).body)).toStrictEqual({ client_id: 'app', token: 'expired' });
    expect(clear).toHaveBeenCalledExactlyOnceWith();
  });
});

describe('device sign-in', () => {
  it('continues pending and throttled polls until authorized', async () => {
    expect.assertions(4);
    const { client, request, save } = fixture();
    request
      .mockResolvedValueOnce(Response.json(DEVICE))
      .mockResolvedValueOnce(Response.json({ error: 'authorization_pending' }, { status: 400 }))
      .mockResolvedValueOnce(new Response(undefined, { status: 429 }))
      .mockResolvedValueOnce(Response.json(GRANT));
    const device = await client.oauth.startDevice();
    await client.oauth.poll(device);
    expect(captured(request, 0).url).toBe('https://auth.trakt.tv/oauth/device/code');
    expect(captured(request, 1).url).toBe('https://auth.trakt.tv/oauth/device/token');
    expect(request).toHaveBeenCalledTimes(4);
    expect(save).toHaveBeenCalledExactlyOnceWith(GRANT);
  });

  it.each([undefined, 'route'])('stops polling with an AbortError when cancelled with %s', async (reason) => {
    expect.assertions(2);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json(DEVICE));
    const device = await client.oauth.startDevice();
    const controller = new AbortController();
    const polling = client.oauth.poll(device, controller.signal);
    controller.abort(reason);
    const cause: unknown = controller.signal.reason;
    await expect(polling).rejects.toMatchObject({ name: 'AbortError', code: 'ABORT_ERR', cause });
    expect(request).toHaveBeenCalledOnce();
  });

  it('refuses to poll if the next interval extends past expiry', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json({ ...DEVICE, expires_in: 1, interval: 2 }));
    const expiring = await client.oauth.startDevice();
    await expect(client.oauth.poll(expiring)).rejects.toThrow('expired_token');
    expect(request).toHaveBeenCalledOnce();
  });
});
