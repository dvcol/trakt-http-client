import type { ApiOauthAuthorizeParams } from './generated/api.ts';

import { sha256 } from '@noble/hashes/sha2.js';
import { z } from 'zod';
import { OAuthError } from './error.ts';

const ENTROPY = 32;
const MAX_AGE = 900_000;
const INVALID = 400;
const RANDOM = z.string().regex(/^[A-Za-z0-9_-]{43}$/u);
const ATTEMPT = z.object({
  clientId: z.string().min(1),
  redirectUri: z.string().min(1),
  createdAt: z.int().nonnegative(),
  state: RANDOM,
  verifier: RANDOM,
});

type OAuthAttempt = z.infer<typeof ATTEMPT>;

/** Scope one slot to the client, redirect and browsing context. Consume only a matching state, atomically. */
interface OAuthAttemptStore {
  save: (attempt: OAuthAttempt) => undefined;
  consume: (state: string) => OAuthAttempt | undefined;
  clear: () => undefined;
}

interface Application {
  clientId: string;
  redirectUri: string;
}

/** Preserve the synchronous authorize() contract while using browser entropy and portable SHA-256. */
function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCodePoint(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function authorize(application: Application, store: OAuthAttemptStore): string {
  const { clientId, redirectUri } = application;
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(ENTROPY)));
  const state = base64Url(crypto.getRandomValues(new Uint8Array(ENTROPY)));
  const challenge = base64Url(sha256(new TextEncoder().encode(verifier)));
  const params = {
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  } satisfies ApiOauthAuthorizeParams;
  store.save({ clientId, redirectUri, state, verifier, createdAt: Date.now() });
  return `https://auth.trakt.tv/oauth/authorize?${new URLSearchParams(params).toString()}`;
}

/** Treat persisted data as untrusted. Never pass the verifier or provider code to an error. */
function consume(application: Application, store: OAuthAttemptStore, state: string): string {
  const parsed = ATTEMPT.safeParse(store.consume(state));
  if (!parsed.success) throw new OAuthError(INVALID, 'invalid_callback');
  const attempt = parsed.data;
  const age = Date.now() - attempt.createdAt;
  if (
    attempt.state !== state ||
    attempt.clientId !== application.clientId ||
    attempt.redirectUri !== application.redirectUri ||
    age < 0 ||
    age >= MAX_AGE
  ) {
    throw new OAuthError(INVALID, 'invalid_callback');
  }
  return attempt.verifier;
}

function memoryStore(): OAuthAttemptStore {
  let pending: OAuthAttempt | undefined;
  return {
    save(attempt): undefined {
      pending = attempt;
    },
    consume(state): OAuthAttempt | undefined {
      const attempt = state === pending?.state ? pending : undefined;
      if (attempt) pending = undefined;
      return attempt;
    },
    clear(): undefined {
      pending = undefined;
    },
  };
}

export { authorize, consume, memoryStore };
export type { OAuthAttempt, OAuthAttemptStore };
