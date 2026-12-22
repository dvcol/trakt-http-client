import type { Fixture } from './fixture.ts';
import { setImmediate } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { fixture, GRANT } from './fixture.ts';

const PREVIOUS = { ...GRANT, access_token: 'previous', refresh_token: 'older' };
const DEVICE = {
  device_code: 'device',
  user_code: 'display',
  verification_url: 'https://test.invalid/device',
  interval: 0.001,
  expires_in: 60,
};

/** Exchange the state from the real authorization URL. */
async function login({ client }: Fixture): Promise<void> {
  const state = new URL(client.oauth.authorize()).searchParams.get('state') ?? '';
  await client.oauth.exchange('code', state);
}

describe('superseded sign-ins', () => {
  it('discards an earlier exchange even if the provider ignores cancellation', async () => {
    expect.assertions(3);
    const account = fixture();
    const earlier = Promise.withResolvers<Response>();
    account.request.mockReturnValueOnce(earlier.promise).mockResolvedValueOnce(Response.json(GRANT));
    const first = login(account);
    await login(account);
    earlier.resolve(Response.json(PREVIOUS));
    await expect(first).rejects.toThrow('session_changed');
    expect(account.save).toHaveBeenCalledExactlyOnceWith(GRANT);
    expect(account.options.current()).toStrictEqual(GRANT);
  });

  it('consumes a device once even if two callers poll in parallel', async () => {
    expect.assertions(3);
    const { client, request, save } = fixture();
    request.mockResolvedValueOnce(Response.json(DEVICE)).mockResolvedValueOnce(Response.json(GRANT));
    const device = await client.oauth.startDevice();
    const polling = client.oauth.poll(device);
    await expect(client.oauth.poll(device)).rejects.toThrow('session_changed');
    await polling;
    expect(request).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledExactlyOnceWith(GRANT);
  });

  it.each(['logout', 'browser'])('refuses to poll an old device after %s', async (action) => {
    expect.assertions(3);
    const { client, request, save } = fixture();
    request.mockResolvedValueOnce(Response.json(DEVICE)).mockResolvedValueOnce(Response.json(GRANT));
    const device = await client.oauth.startDevice();
    if (action === 'logout') await client.oauth.revoke();
    else client.oauth.authorize();
    await expect(client.oauth.poll(device)).rejects.toThrow('session_changed');
    expect(request).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });
});

/** Hold an authenticated read until the original account has been disconnected. */
async function pendingRead(account: Fixture): Promise<{ result: ReturnType<Fixture['client']['movies']['trending']>; finish: () => void }> {
  await account.save(PREVIOUS);
  const old = Promise.withResolvers<Response>();
  account.request
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce(new Response(undefined, { status: 204 }))
    .mockResolvedValueOnce(Response.json(GRANT))
    .mockResolvedValueOnce(Response.json([]));
  const result = account.client.movies.trending();
  await setImmediate();
  return {
    result,
    finish: (): void => {
      old.resolve(new Response(undefined, { status: 401 }));
    },
  };
}

it('never replays a late unauthorized request under a later login', async () => {
  expect.assertions(3);
  const account = fixture();
  const read = await pendingRead(account);
  await account.client.oauth.revoke();
  expect(account.options.current()).toBeUndefined();
  await login(account);
  read.finish();
  await expect(read.result).rejects.toThrow('session_changed');
  expect(account.request).toHaveBeenCalledTimes(3);
});

it('stops a late read when a login replaces the grant without a logout', async () => {
  expect.assertions(2);
  const account = fixture();
  const read = await pendingRead(account);
  account.request.mockReset().mockResolvedValueOnce(Response.json(GRANT));
  await login(account);
  read.finish();
  await expect(read.result).rejects.toThrow('session_changed');
  expect(account.request).toHaveBeenCalledOnce();
});
