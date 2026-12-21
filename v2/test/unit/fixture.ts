import type { Mock } from 'vitest';
import type { Trakt, TraktGrant, TraktOptions } from '../../src/index.ts';

import { vi } from 'vitest';
import { createTrakt } from '../../src/index.ts';

const LAST = -1;
const REDIRECT = 'https://test.invalid/auth/trakt';
const GRANT: TraktGrant = {
  access_token: 'fresh',
  refresh_token: 'rotated',
  created_at: 1_700_000_000,
  expires_in: 3600,
  scope: 'public',
  token_type: 'bearer',
};

interface Fixture {
  client: Trakt;
  request: Mock<typeof fetch>;
  save: Mock<TraktOptions['save']>;
  clear: Mock<TraktOptions['clear']>;
  options: TraktOptions;
}

/** Keep all traffic intercepted and each simulated account independent. */
function fixture(): Fixture {
  const request = vi.fn<typeof fetch>();
  const save = vi.fn<TraktOptions['save']>().mockReturnValue(Promise.resolve());
  const clear = vi.fn<TraktOptions['clear']>().mockReturnValue(Promise.resolve());
  const options = {
    clientId: 'app',
    redirectUri: REDIRECT,
    current: (): TraktGrant | undefined => save.mock.calls.at(LAST)?.[0],
    save,
    clear,
    fetch: request,
  };
  return { client: createTrakt(options), options, request, save, clear };
}
/** Inspect the Fetch boundary without casting a mock's overloaded argument types. */
function captured(request: Fixture['request'], index: number): { url: string; headers: Headers; body: string } {
  const call = request.mock.calls[index];
  if (!call) throw new RangeError('Expected another HTTP request');
  const [target, init] = call;
  const url = target instanceof Request ? target.url : target.toString();
  const body = init?.body;
  if (body !== undefined && typeof body !== 'string') throw new TypeError('Expected a JSON body');
  return { url, headers: new Headers(init?.headers), body: body ?? '' };
}

export { fixture, GRANT, REDIRECT, captured };
export type { Fixture };
