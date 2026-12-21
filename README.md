# Trakt HTTP client

Version 2 is a breaking rewrite for Node 26 and ESM. It exports `createTrakt` from `@dvcol/trakt-http-client` and covers ten operations from the [Trakt OpenAPI contract](https://developer.trakt.tv/openapi.json) through [open-api-fetch-client](https://github.com/dvcol/open-api-fetch-client).

## Migrating from 1.x

The old client classes, CommonJS build and deep imports are gone. Use the root import and the account callbacks below. History IDs are decimal strings so adjacent 64-bit values stay distinct. Consumers that need the former endpoint catalog can stay on the [1.7.0 release](https://github.com/dvcol/trakt-http-client/tree/v1.7.0).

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

Use Node from `.node-version` and pnpm from `package.json`. While the shared dependencies are unpublished, put the two source checkouts in `.local/lint-config` and `.local/open-api-fetch-client` or link built sibling checkouts there. The [build workflow](.github/workflows/build.yml) pins the tested revisions. For fresh source checkouts, run these commands from the repository root.

```sh
pnpm --dir .local/lint-config install --ignore-workspace --ignore-scripts --frozen-lockfile
pnpm --dir .local/lint-config --ignore-workspace run build
pnpm install --frozen-lockfile
pnpm exec tsc -p .local/open-api-fetch-client/tsconfig.build.json
pnpm run verify
```

The generated module stays out of Git. Run `pnpm run generate` after changing the contract. The [consumer fixture](fixtures/consumer.ts) resolves local sources in the editor. Its package test copies only the TypeScript entry into a clean project and checks it against the installed tarball without Orval or local type aliases.

## Contract review

Run `pnpm run update:contract` to refresh the selected operations, security schemes and hosts. A missing or duplicate operation ID requires manual review. The weekly and manual workflows run the [breaking change check](https://github.com/oasdiff/oasdiff-action), compare two generations and test intercepted HTTP. Only the normalized JSON snapshot crosses into the draft PR job. Enable GitHub Actions pull request creation in repository settings for that job. Nothing merges or publishes automatically.

## Release

Keep publication manual. First replace both local overrides with tested registry dependencies. Remove the temporary source checkouts, the linked generator compilation and the consumer test's local override. Regenerate the lockfile and verify the tarball from a clean checkout. The release and publish workflows require those registry dependencies.

Use the protected `github` environment on main and the `npm` environment on release tags. Configure npm trusted publishing for `publish.yml`. The first v2 release uses the manifest version `2.0.0`. Keep **Skip npm publish** selected until publication is approved.
