# Trakt HTTP client v2 preview

This private preview is a separate Node 26 project. It exercises ten operations from the [Trakt OpenAPI contract](https://developer.trakt.tv/openapi.json) through [open-api-fetch-client](https://github.com/dvcol/open-api-fetch-client). The root package remains on v1.

## Try the client

Call `createTrakt` once per account. Provide the public `clientId`, exact registered HTTPS `redirectUri`, and three credential callbacks. `current()` reads the latest grant synchronously. `save(grant)` and `clear()` persist changes before resolving. Never log the callback URI, credentials or provider response bodies.

```ts
import { createTrakt } from '@dvcol/trakt-http-client';

const client = createTrakt({ clientId, redirectUri, current, save, clear });
const signInUrl = client.oauth.authorize();
// Redirect the browser, then handle the callback in this same session.
await client.oauth.exchange(code, state);
const page = await client.movies.trending({ page: 1, limit: 20 }, { signal });
const plays = await client.history.list({ type: 'movies', id: '17' }, { page: 1 }, signal);
```

- [PKCE](https://developer.trakt.tv/docs/pkce) uses a fresh verifier and state. Starting a new authorization replaces the pending callback. For device sign-in, show the user the verification URL and user code from `startDevice()`, then call `poll(device, signal)`. Use `refresh()` or `revoke()` on the same OAuth client.
- API methods return data, headers and status. Rejected authenticated reads share an in-flight refresh. Writes are never replayed. Each viewing has an exact decimal string ID. Pass only selected viewing IDs to `history.remove(ids)`.
- There is no response cache. Supply a common `RateLimit` for separate clients that share a [rate limit](https://developer.trakt.tv/docs/rate-limiting). Keep title freshness, account activity and artwork caches in the consuming application.
- This slice supports movie summaries, trending pages, targeted history reads, history writes and the five OAuth operations. Live account verification, additional endpoints and UI belong to later work.

## Development

Use the versions in `.node-version` and `package.json` from this directory. The [verification workflow](../.github/workflows/trakt-v2.yml) pins both unpublished sources. Place those checkouts in `.local/lint-config` and `.local/open-api-fetch-client`. Build the preset in its own directory with a frozen install and `pnpm run build`.

```sh
pnpm install --ignore-scripts --frozen-lockfile
pnpm exec tsc -p .local/open-api-fetch-client/tsconfig.build.json
pnpm run check:generated
pnpm exec turbo run lint:type lint:oxlint lint:oxfmt test:unit test:package
```

The generated module stays out of Git. The packed consumer runs without Orval. Remove both local overrides and the temporary checkout steps once the dependencies have approved registry releases.

## Contract review

Run `pnpm run update:contract` to refresh the selected operations, security schemes and hosts. A missing or duplicate operation ID requires manual review. The weekly and manual workflows run the [breaking change check](https://github.com/oasdiff/oasdiff-action), compare two generations and test intercepted HTTP. Only the normalized JSON snapshot crosses into the draft PR job. Enable GitHub Actions pull request creation in repository settings for that job. Nothing merges or publishes automatically.
