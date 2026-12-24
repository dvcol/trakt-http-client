import type { ApiOauthAuthorizeParams } from './generated/api.ts';

import type { GrantSession, GrantStore } from './session.ts';

import { createHash, randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

import { z } from 'zod';

import { OAuthError, authorizedFetch } from './error.ts';
import { createClient } from './generated/api.ts';
import { decode } from './identifiers.ts';

const ORIGIN = 'https://auth.trakt.tv';
const ENTROPY = 32;
const SECOND = 1000;
const PENDING = 400;
const SLOW_DOWN = 429;
const SUCCESS = 200;
const DEVICE = z.object({
  device_code: z.string().min(1),
  user_code: z.string(),
  verification_url: z.url(),
  expires_in: z.number().positive(),
  interval: z.number().positive(),
});

interface OAuthOptions extends GrantStore {
  clientId: string;
  redirectUri: string;
  fetch?: typeof globalThis.fetch;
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
  readonly #session: GrantSession;
  #pending: Authorization | Device | undefined;

  public constructor(options: OAuthOptions, session: GrantSession) {
    this.#options = options;
    this.#session = session;
    this.#api = createClient({ baseUrl: ORIGIN, fetch: authorizedFetch(options.fetch ?? globalThis.fetch), decode: decodeGrant }).oauth;
  }

  public authorize(): string {
    this.#session.beginLogin();
    this.#pending = begin(this.#options);
    return this.#pending.url;
  }

  /** Consume state once. Keep the exact configured redirect URI for both grant types. */
  public async exchange(code: string, state: string, signal?: AbortSignal): Promise<void> {
    const pending = this.#pending;
    if (!pending || !('state' in pending) || state !== pending.state || !code) throw new OAuthError(PENDING, 'invalid_callback');
    this.#pending = undefined;
    await this.#token({ code, code_verifier: pending.verifier, grant_type: 'authorization_code' }, this.#session.loginSignal(signal));
  }

  public async refresh(signal?: AbortSignal): Promise<void> {
    await this.#session.refresh(async (token, lifetime) => {
      await this.#token({ refresh_token: token, grant_type: 'refresh_token' }, lifetime);
    }, signal);
  }

  async #token(
    grant: { code: string; code_verifier: string; grant_type: 'authorization_code' } | { refresh_token: string; grant_type: 'refresh_token' },
    signal: AbortSignal,
  ): Promise<void> {
    const { clientId, redirectUri } = this.#options;
    const result = await this.#api.token({ client_id: clientId, redirect_uri: redirectUri, ...grant }, { signal });
    if (grant.grant_type === 'authorization_code') return this.#session.signIn(result.data, signal);
    if (grant.refresh_token !== this.#options.current()?.refresh_token) throw new OAuthError(PENDING, 'session_changed');
    return this.#session.save(result.data, signal);
  }

  public async startDevice(signal?: AbortSignal): Promise<Device> {
    this.#session.beginLogin(signal);
    this.#pending = undefined;
    const lifetime = this.#session.loginSignal(signal);
    const result = await this.#api.deviceCode({ client_id: this.#options.clientId }, { signal: lifetime });
    lifetime.throwIfAborted();
    const parsed = DEVICE.safeParse(result.data);
    if (!parsed.success) throw new OAuthError(SUCCESS, 'invalid_device_response');
    this.#pending = Object.freeze({ ...parsed.data, expiresAt: Date.now() + parsed.data.expires_in * SECOND });
    return this.#pending;
  }

  public async poll(device: Device, signal?: AbortSignal): Promise<void> {
    if (this.#pending !== device) throw new OAuthError(PENDING, 'session_changed');
    const lifetime = this.#session.loginSignal(signal);
    this.#pending = undefined;
    return this.#poll(device, device.interval * SECOND, lifetime);
  }

  /** Delay each request until its interval elapses and stop before the device code expires. */
  async #poll(device: Device, interval: number, signal: AbortSignal): Promise<void> {
    await waitForDevice(device, interval, signal);
    try {
      const body = { client_id: this.#options.clientId, code: device.device_code };
      const response = await this.#api.deviceToken(body, { signal });
      await this.#session.signIn(response.data, signal);
    } catch (error) {
      if (!(error instanceof OAuthError)) throw error;
      const pending = error.status === PENDING && ['authorization_pending', 'oauth_failed'].includes(error.message);
      if (!pending && error.status !== SLOW_DOWN) throw error;
      const next = pending ? interval : Math.max(interval + device.interval * SECOND, error.retryAt - Date.now());
      await this.#poll(device, next, signal);
    }
  }

  public async revoke(signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    this.#pending = undefined;
    await this.#session.revoke(async (token) => {
      await this.#api.revoke({ client_id: this.#options.clientId, token }, { ...(signal && { signal }) });
    });
  }
}

export { OAuth };
export type { OAuthOptions };
