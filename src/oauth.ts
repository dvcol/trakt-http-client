import type { OAuthAttemptStore } from './authorization.ts';
import type { GrantSession, GrantStore } from './session.ts';

import { z } from 'zod';

import { OAuthError, authorizedFetch } from './error.ts';
import { createClient } from './generated/api.ts';
import { authorize, consume, memoryStore } from './authorization.ts';
import { delay } from './delay.ts';
import { decode } from './identifiers.ts';

const ORIGIN = 'https://auth.trakt.tv';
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
  attempts?: OAuthAttemptStore;
}

interface Device extends z.infer<typeof DEVICE> {
  expiresAt: number;
}

type Endpoints = ReturnType<typeof createClient>['oauth'];

/** Stop polling before a slow response can schedule a request past expiry. */
async function waitForDevice(device: Device, interval: number, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  if (Date.now() + interval >= device.expiresAt) throw new OAuthError(PENDING, 'expired_token');
  await delay(interval, signal);
  if (Date.now() >= device.expiresAt) throw new OAuthError(PENDING, 'expired_token');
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
  readonly #attempts: OAuthAttemptStore;
  #pending: Device | undefined;

  public constructor(options: OAuthOptions, session: GrantSession) {
    this.#options = options;
    this.#attempts = options.attempts ?? memoryStore();
    this.#session = session;
    this.#api = createClient({ baseUrl: ORIGIN, fetch: authorizedFetch(options.fetch ?? globalThis.fetch), decode: decodeGrant }).oauth;
  }

  public authorize(): string {
    this.#session.beginLogin();
    this.#pending = undefined;
    this.#attempts.clear();
    return authorize(this.#options, this.#attempts);
  }

  /** Consume state once. Keep the exact configured redirect URI for both grant types. */
  public async exchange(code: string, state: string, signal?: AbortSignal): Promise<void> {
    if (!code || !state) throw new OAuthError(PENDING, 'invalid_callback');
    const lifetime = this.#session.loginSignal(signal);
    const verifier = consume(this.#options, this.#attempts, state);
    await this.#token({ code, code_verifier: verifier, grant_type: 'authorization_code' }, lifetime);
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
    this.#attempts.clear();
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
    // A storage failure must not leave the current session or an in-flight sign-in active.
    const revoking = this.#session.revoke(async (token) => {
      await this.#api.revoke({ client_id: this.#options.clientId, token }, { ...(signal && { signal }) });
    });
    try {
      this.#attempts.clear();
    } finally {
      await revoking;
    }
  }
}

export { OAuth };
export type { OAuthOptions };
