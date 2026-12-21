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
