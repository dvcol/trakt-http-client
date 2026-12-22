import type { Fixture } from './fixture.ts';
import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { createTrakt, RateLimit } from '../../src/index.ts';
import { fixture, GRANT } from './fixture.ts';

const ENTRY = { movies: [{ title: 'Test' }] };

// Node's promise timers bypass Vitest's global clock. Route this suite's waits through it.
vi.mock('node:timers/promises', () => ({
  setTimeout: async (milliseconds: number): Promise<void> => {
    const timer = Promise.withResolvers<boolean>();
    globalThis.setTimeout(timer.resolve, milliseconds, true);
    await timer.promise;
  },
}));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('account limits', () => {
  it('shares one write slot per second between consumers', async () => {
    expect.assertions(2);
    const { request, options } = fixture();
    const limits = new RateLimit();
    const connection = { ...options, limits };
    request.mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({}));
    const pending = Promise.all([createTrakt(connection).history.add(ENTRY), createTrakt(connection).history.add(ENTRY)]);
    await vi.advanceTimersByTimeAsync(999);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toHaveLength(2);
  });

  it.each([401, 429])('never replays a write after %i', async (status) => {
    expect.assertions(2);
    const { client, save, request } = fixture();
    await save(GRANT);
    request.mockResolvedValueOnce(new Response(undefined, { status }));
    await expect(client.history.add(ENTRY)).rejects.toThrow(`HTTP ${status}`);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('honors both the retry interval and the later bucket reset', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    const headers = { 'Retry-After': '1', 'X-Ratelimit': JSON.stringify({ remaining: 0, until: new Date(Date.now() + 3000).toISOString() }) };
    request.mockResolvedValueOnce(new Response(undefined, { status: 429, headers })).mockResolvedValueOnce(Response.json([]));
    const page = client.movies.trending();
    await vi.advanceTimersByTimeAsync(2999);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(page).resolves.toMatchObject({ data: [] });
  });

  it('bounds backoff when rate headers are missing', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    request.mockResolvedValue(new Response(undefined, { status: 429 }));
    await Promise.all([expect(client.movies.trending()).rejects.toThrow('HTTP 429'), vi.advanceTimersByTimeAsync(6000)]);
    expect(request).toHaveBeenCalledTimes(3);
  });
});

describe('credential errors', () => {
  it('suppresses malformed response bodies even on success', async () => {
    expect.assertions(1);
    const { client, request, save } = fixture();
    await save(GRANT);
    request.mockResolvedValueOnce(new Response('secret-token'));
    await expect(client.oauth.refresh()).rejects.toMatchObject({ name: 'OAuthError', message: 'invalid_response' });
  });
});

const DEVICE = {
  device_code: 'device',
  user_code: 'display',
  verification_url: 'https://test.invalid/device',
  interval: 1,
  expires_in: 60,
};

/** Simulate a provider that specifies a longer wait than the ordinary polling interval. */
function throttled(seconds: string): Response {
  return new Response(undefined, { status: 429, headers: { 'Retry-After': seconds } });
}

/** Issue a code through the same account that will poll it. */
async function deviceFixture(): Promise<Fixture & { device: Awaited<ReturnType<Fixture['client']['oauth']['startDevice']>> }> {
  const account = fixture();
  account.request.mockResolvedValueOnce(Response.json(DEVICE));
  const device = await account.client.oauth.startDevice();
  account.request.mockClear();
  return { ...account, device };
}

describe('device polling', () => {
  it('respects Retry-After before sending another device token request', async () => {
    expect.assertions(3);
    const { client, device, request, save } = await deviceFixture();
    request.mockResolvedValueOnce(throttled('10')).mockResolvedValueOnce(Response.json(GRANT));
    const poll = client.oauth.poll(device);
    await vi.advanceTimersByTimeAsync(10_999);
    expect(request).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    await poll;
    expect(request).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledExactlyOnceWith(GRANT);
  });

  it('stops without retrying when the throttle would outlive the device code', async () => {
    expect.assertions(2);
    const { client, device, request } = await deviceFixture();
    request.mockResolvedValueOnce(throttled('90')).mockResolvedValueOnce(Response.json(GRANT));
    const poll = client.oauth.poll(device);
    await Promise.all([expect(poll).rejects.toThrow('expired_token'), vi.advanceTimersByTimeAsync(4000)]);
    expect(request).toHaveBeenCalledOnce();
  });

  it('drops a device token arriving after sign-out', async () => {
    expect.assertions(2);
    const { client, device, request, save } = await deviceFixture();
    const response = Promise.withResolvers<Response>();
    request.mockReturnValueOnce(response.promise);
    const poll = client.oauth.poll(device);
    await vi.advanceTimersByTimeAsync(1000);
    await client.oauth.revoke();
    response.resolve(Response.json(GRANT));
    await expect(poll).rejects.toThrow('session_changed');
    expect(save).not.toHaveBeenCalled();
  });
});
