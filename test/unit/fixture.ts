import type { Mock } from 'vitest';
import type { Trakt, TraktGrant, TraktOptions } from '../../src/index.ts';

import { vi } from 'vitest';
import { createTrakt } from '../../src/index.ts';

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
function fixture(beforeSave?: () => Promise<void>): Fixture {
  let grant: TraktGrant | undefined;
  const request = vi.fn<typeof fetch>();
  async function persist(value?: TraktGrant): Promise<void> {
    if (value) await beforeSave?.();
    grant = value;
  }
  const save = vi.fn<TraktOptions['save']>(persist);
  const clear = vi.fn<TraktOptions['clear']>(async () => persist());
  const options = {
    clientId: 'app',
    redirectUri: REDIRECT,
    current: (): TraktGrant | undefined => grant,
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
