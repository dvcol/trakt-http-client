import { setTimeout as delay } from 'node:timers/promises';

import { z } from 'zod';

const SECOND = 1000;
const READ_LIMIT = 500;
const WINDOW = 300_000;
const LIMITED = 429;
const BACKOFF_BASE = 2;
const MAX_RETRIES = 2;
const RATE = z.object({ remaining: z.number(), until: z.string() });

/** Trakt may send either a Retry-After delay or an exhausted bucket. Ignore malformed optional metadata. */
function retryAt(headers: Headers): number {
  const seconds = Number(headers.get('retry-after'));
  const earliest = Number.isFinite(seconds) && seconds > 0 ? Date.now() + seconds * SECOND : 0;
  const raw = headers.get('x-ratelimit');
  if (raw === null || raw === '') return earliest;
  try {
    const rate = RATE.safeParse(JSON.parse(raw));
    if (!rate.success || rate.data.remaining > 0) return earliest;
    const until = Date.parse(rate.data.until);
    return Number.isFinite(until) ? Math.max(earliest, until) : earliest;
  } catch {
    return earliest;
  }
}

/** Share one limiter per account, or per client ID and egress address for anonymous reads. */
class RateLimit {
  readonly #reads: number[] = [];
  #nextWrite = 0;
  #after = 0;

  /** Reserve a slot synchronously after every wait so concurrent writers cannot take the same slot. */
  public async reserve(read: boolean, signal?: AbortSignal | null): Promise<void> {
    signal?.throwIfAborted();
    const now = Date.now();
    while (this.#reads.length > 0 && (this.#reads[0] ?? now) <= now - WINDOW) this.#reads.shift();
    const nextRead = this.#reads.length >= READ_LIMIT ? (this.#reads[0] ?? now) + WINDOW : now;
    const wait = Math.max(this.#after, read ? nextRead : this.#nextWrite) - now;
    if (wait > 0) {
      await delay(wait, undefined, { signal: signal ?? undefined });
      await this.reserve(read, signal);
      return;
    }
    if (read) this.#reads.push(now);
    else this.#nextWrite = now + SECOND;
  }

  /** Honor response headers on writes too, but never replay a write. */
  public observe(response: Response, attempt: number): void {
    const until = retryAt(response.headers);
    if (response.status === LIMITED && until <= Date.now()) {
      const backoff = SECOND * (BACKOFF_BASE ** attempt + Math.random());
      this.#after = Math.max(this.#after, Date.now() + backoff);
    } else this.#after = Math.max(this.#after, until);
  }
}

/** Bound only idempotent read retries. A cancelled wait cannot schedule another request. */
function limitRequests(limit: RateLimit, request: typeof fetch): typeof fetch {
  async function send(input: RequestInfo | URL, init: RequestInit = {}, attempt = 0): Promise<Response> {
    const read = init.method === 'GET' || init.method === 'HEAD';
    await limit.reserve(read, init.signal);
    init.signal?.throwIfAborted();
    const response = await request(input, { ...init, redirect: 'error' });
    // Let Fetch dispose of late bodies, including 429s, without scheduling another retry.
    if (init.signal?.aborted === true) return response;
    limit.observe(response, attempt);
    if (!read || response.status !== LIMITED || attempt >= MAX_RETRIES) return response;
    await response.body?.cancel();
    return send(input, init, attempt + 1);
  }
  return send;
}

export { RateLimit, limitRequests, retryAt };
