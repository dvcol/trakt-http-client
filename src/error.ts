import { z } from 'zod';

import { retryAt } from './rate.ts';

const FAILURE = z.object({
  error: z.enum(['invalid_grant', 'invalid_client', 'invalid_request', 'access_denied', 'authorization_pending', 'slow_down', 'expired_token']),
});

/** Expose only status, retry time and a recognized code. Never pass a response or credentials to a caller. */
class OAuthError extends Error {
  public readonly status: number;
  public readonly retryAt: number;
  public constructor(status: number, code: string, retryTime = 0) {
    super(code);
    this.name = 'OAuthError';
    this.status = status;
    this.retryAt = retryTime;
  }
}

/** Some device errors have no JSON envelope. Do not retain free-form error descriptions. */
async function errorCode(response: Response): Promise<string> {
  const text = await response.text();
  if (text === '') return 'oauth_failed';
  try {
    const failure = FAILURE.safeParse(JSON.parse(text));
    if (failure.success) return failure.data.error;
  } catch {
    return 'invalid_response';
  }
  return 'oauth_failed';
}

/** Keep token requests on the OAuth host, including when a server returns a redirect. */
function authorizedFetch(request: typeof fetch): typeof fetch {
  return async (input, init): Promise<Response> => {
    const response = await request(input, { ...init, redirect: 'error' });
    if (response.ok) return response;
    const retryTime = retryAt(response.headers);
    throw new OAuthError(response.status, await errorCode(response), retryTime);
  };
}

export { OAuthError, authorizedFetch };
