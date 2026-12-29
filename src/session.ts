import type { ApiOauthToken200 } from './generated/api.ts';

import { z } from 'zod';

import { OAuthError } from './error.ts';

const SESSION_ERROR = 400;
const SUCCESS = 200;
const TOKEN = z.string().regex(/^\S+$/u);
const GRANT = z.object({
  access_token: TOKEN,
  refresh_token: TOKEN,
  token_type: z.string(),
  scope: z.string(),
  expires_in: z.int().positive(),
  created_at: z.int().positive(),
});

/** A host can retain a rotated pair even when the response omits descriptive metadata. */
const RENEWAL = GRANT.partial({ scope: true, token_type: true });

interface GrantStore {
  clear: () => Promise<void>;
  save: (grant: ApiOauthToken200) => Promise<void>;
  current: () => ApiOauthToken200 | undefined;
}

type Rotate = (refreshToken: string, signal: AbortSignal) => Promise<void>;

/** A single-use refresh must finish for the account even if an individual subscriber leaves. */
async function waitForRotation(rotation: Promise<void>, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    await rotation;
    return;
  }
  const cancelled = Promise.withResolvers<never>();
  const cancellation = AbortSignal.any([signal]);
  const cancel = (): void => {
    cancelled.reject(cancellation.reason);
  };
  if (cancellation.aborted) cancel();
  else cancellation.addEventListener('abort', cancel, { once: true });
  try {
    await Promise.race([rotation, cancelled.promise]);
  } finally {
    cancellation.removeEventListener('abort', cancel);
  }
}

/** One lifetime per sign-in session. Revoking it invalidates every outstanding grant request. */
class GrantSession {
  readonly #store: GrantStore;
  #attempt = new AbortController();
  #lifetime = new AbortController();
  #rotation: Promise<void> | undefined;
  #saving: Promise<void> | undefined;

  public constructor(store: GrantStore) {
    this.#store = store;
  }

  /** Reject new work during logout and cancel pending sign-ins together. */
  public signal(caller?: AbortSignal): AbortSignal {
    const { signal } = this.#lifetime;
    signal.throwIfAborted();
    if (!caller) return signal;
    caller.throwIfAborted();
    return AbortSignal.any([signal, caller]);
  }

  /** Supersede both browser and device requests, but leave the current account usable until sign-in succeeds. */
  public beginLogin(caller?: AbortSignal): void {
    this.#lifetime.signal.throwIfAborted();
    caller?.throwIfAborted();
    if (this.#saving) throw new OAuthError(SESSION_ERROR, 'session_changed');
    this.#attempt.abort(new OAuthError(SESSION_ERROR, 'session_changed'));
    this.#attempt = new AbortController();
  }

  public loginSignal(caller?: AbortSignal): AbortSignal {
    return AbortSignal.any([this.signal(caller), this.#attempt.signal]);
  }

  /** A login changes the account boundary. A token refresh stays inside the same session. */
  public async signIn(data: unknown, signal: AbortSignal): Promise<void> {
    await this.save(data, signal);
    if (this.#lifetime.signal.aborted) return;
    this.#invalidate();
    this.#lifetime = new AbortController();
  }

  /** A provider may still return a response after cancellation. Check again at the persistence boundary. */
  public async save(data: unknown, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    const grant = GRANT.safeParse(data);
    if (!grant.success) throw new OAuthError(SUCCESS, 'invalid_token_response');
    if (this.#saving) throw new OAuthError(SESSION_ERROR, 'session_changed');
    this.#saving = this.#store.save(grant.data);
    try {
      await this.#saving;
    } finally {
      this.#saving = undefined;
    }
  }

  /** Browser and API callers join the same exchange of the current single-use credential. */
  public async refresh(rotate: Rotate, caller?: AbortSignal): Promise<void> {
    caller?.throwIfAborted();
    const signal = this.signal();
    const current = this.#store.current();
    if (!current) throw new OAuthError(SESSION_ERROR, 'signed_out');
    this.#rotation ??= this.#rotate(rotate, current.refresh_token, signal);
    await waitForRotation(this.#rotation, caller);
  }

  /** A late completion from an old session must never release the next session's rotation. */
  async #rotate(rotate: Rotate, token: string, signal: AbortSignal): Promise<void> {
    try {
      await rotate(token, signal);
    } finally {
      if (!signal.aborted) this.#rotation = undefined;
    }
  }

  #invalidate(): void {
    this.#lifetime.abort(new OAuthError(SESSION_ERROR, 'session_changed'));
    this.#rotation = undefined;
  }

  /** Invalidate pending requests immediately and finish an already-started save before clearing its grant. */
  public async revoke(disconnect: (accessToken: string) => Promise<void>): Promise<void> {
    this.#lifetime.signal.throwIfAborted();
    this.#invalidate();
    try {
      if (this.#saving) await this.#saving;
      const current = this.#store.current();
      if (!current) return;
      await disconnect(current.access_token);
      if (current.access_token === this.#store.current()?.access_token) await this.#store.clear();
    } finally {
      this.#lifetime = new AbortController();
    }
  }
}

export { GrantSession, RENEWAL, TOKEN };
export type { GrantStore };
