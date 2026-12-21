import type { ApiOauthAuthorizeParams, ApiOauthToken200 } from './generated/api.ts';

import { createHash, randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

import { z } from 'zod';

import { OAuthError, authorizedFetch } from './error.ts';
import { createClient } from './generated/api.ts';
import { decode } from './viewings.ts';

const ORIGIN = 'https://auth.trakt.tv';
const ENTROPY = 32;
const SECOND = 1000;
const PENDING = 400;
const SLOW_DOWN = 429;
const SUCCESS = 200;
const GRANT = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  token_type: z.string(),
  scope: z.string(),
  expires_in: z.number().positive(),
  created_at: z.number(),
});
const DEVICE = z.object({
  device_code: z.string().min(1),
  user_code: z.string(),
  verification_url: z.url(),
  expires_in: z.number().positive(),
  interval: z.number().positive(),
});

interface OAuthOptions {
  clientId: string;
  redirectUri: string;
  fetch?: typeof globalThis.fetch;
  /** Persist rotated credentials in the caller's secret store. */
  clear: () => Promise<void>;
  save: (grant: ApiOauthToken200) => Promise<void>;
  current: () => ApiOauthToken200 | undefined;
}

interface Authorization {
  state: string;
  verifier: string;
  url: string;
}

interface Device extends z.infer<typeof DEVICE> {
  expiresAt: number;
}

type Endpoints = ReturnType<typeof createClient>['oauth'];

/** Stop polling before a slow response can schedule a request past expiry. */
async function waitForDevice(device: Device, interval: number, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  if (Date.now() + interval >= device.expiresAt) throw new OAuthError(PENDING, 'expired_token');
  await delay(interval, undefined, { signal });
  if (Date.now() >= device.expiresAt) throw new OAuthError(PENDING, 'expired_token');
}

/** Generate independent state and verifier values for each browser login. */
function begin(options: OAuthOptions): Authorization {
  const verifier = randomBytes(ENTROPY).toString('base64url');
  const state = randomBytes(ENTROPY).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const params = {
    client_id: options.clientId,
    response_type: 'code',
    redirect_uri: options.redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  } satisfies ApiOauthAuthorizeParams;
  const url = new URL('/oauth/authorize', ORIGIN);
  url.search = new URLSearchParams(params).toString();
  return { state, verifier, url: url.href };
}

/** Treat a malformed grant as a failed login and never store a partial result. */
async function accept(data: unknown, options: OAuthOptions): Promise<void> {
  const parsed = GRANT.safeParse(data);
  if (!parsed.success) throw new OAuthError(SUCCESS, 'invalid_token_response');
  await options.save(parsed.data);
}

/** A malformed token response can include credential fragments in a JSON syntax error. */
async function decodeGrant(response: Response): Promise<unknown> {
  try {
    return await decode(response);
  } catch (error) {
    if (error instanceof SyntaxError) throw new OAuthError(response.status, 'invalid_response');
    throw error;
  }
}

/** Token handling stays on the OAuth origin and never inherits an API bearer header. */
class OAuth {
  readonly #options: OAuthOptions;
  readonly #api: Endpoints;
  #pending: Authorization | undefined;

  public constructor(options: OAuthOptions) {
    this.#options = options;
    this.#api = createClient({ baseUrl: ORIGIN, fetch: authorizedFetch(options.fetch ?? globalThis.fetch), decode: decodeGrant }).oauth;
  }

  public authorize(): string {
    this.#pending = begin(this.#options);
    return this.#pending.url;
  }

  /** Consume state once. Keep the exact configured redirect URI for both grant types. */
  public async exchange(code: string, state: string, signal?: AbortSignal): Promise<void> {
    const pending = this.#pending;
    if (!pending || state !== pending.state || !code) throw new OAuthError(PENDING, 'invalid_callback');
    this.#pending = undefined;
    await this.#token({ code, code_verifier: pending.verifier, grant_type: 'authorization_code' }, signal);
  }

  public async refresh(signal?: AbortSignal): Promise<void> {
    const current = this.#options.current();
    if (!current) throw new OAuthError(PENDING, 'signed_out');
    await this.#token({ refresh_token: current.refresh_token, grant_type: 'refresh_token' }, signal);
  }

  async #token(
    grant: { code: string; code_verifier: string; grant_type: 'authorization_code' } | { refresh_token: string; grant_type: 'refresh_token' },
    signal?: AbortSignal,
  ): Promise<void> {
    const { clientId, redirectUri } = this.#options;
    const result = await this.#api.token({ client_id: clientId, redirect_uri: redirectUri, ...grant }, { ...(signal && { signal }) });
    if ('refresh_token' in grant && grant.refresh_token !== this.#options.current()?.refresh_token) {
      throw new OAuthError(PENDING, 'session_changed');
    }
    await accept(result.data, this.#options);
  }

  public async startDevice(signal?: AbortSignal): Promise<Device> {
    const result = await this.#api.deviceCode({ client_id: this.#options.clientId }, { ...(signal && { signal }) });
    const parsed = DEVICE.safeParse(result.data);
    if (!parsed.success) throw new OAuthError(SUCCESS, 'invalid_device_response');
    return { ...parsed.data, expiresAt: Date.now() + parsed.data.expires_in * SECOND };
  }

  public async poll(device: Device, signal?: AbortSignal): Promise<void> {
    return this.#poll(device, device.interval * SECOND, signal);
  }

  /** Delay each request until its interval elapses and stop before the device code expires. */
  async #poll(device: Device, interval: number, signal?: AbortSignal): Promise<void> {
    await waitForDevice(device, interval, signal);
    try {
      const body = { client_id: this.#options.clientId, code: device.device_code };
      const response = await this.#api.deviceToken(body, { ...(signal && { signal }) });
      await accept(response.data, this.#options);
    } catch (error) {
      if (!(error instanceof OAuthError)) throw error;
      const pending = error.status === PENDING && ['authorization_pending', 'oauth_failed'].includes(error.message);
      if (!pending && error.status !== SLOW_DOWN) throw error;
      const next = pending ? interval : interval + device.interval * SECOND;
      await this.#poll(device, next, signal);
    }
  }

  public async revoke(signal?: AbortSignal): Promise<void> {
    const current = this.#options.current();
    this.#pending = undefined;
    if (!current) return;
    await this.#api.revoke({ client_id: this.#options.clientId, token: current.access_token }, { ...(signal && { signal }) });
    if (current.access_token === this.#options.current()?.access_token) await this.#options.clear();
  }
}

export { OAuth };
export type { OAuthOptions };
