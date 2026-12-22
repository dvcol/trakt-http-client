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

- [PKCE](https://developer.trakt.tv/docs/pkce) uses a fresh verifier and state. Starting either sign-in flow cancels any earlier attempt, including an exchange in flight. A completed login or sign-out cancels outstanding API requests so reads cannot retry under another account. For device sign-in, show the user the verification URL and user code from `startDevice()`, then call `poll(device, signal)` once with the exact returned object. Use `refresh()` or `revoke()` on the same OAuth client. Explicit refreshes and expired reads share one rotation. Cancelling one caller stops its wait. Signing out cancels pending sign-ins and waits for any credential write already in progress. Device polling honors `Retry-After` and stops if the next attempt would reach the expiry time.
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

Git tracks the [selected contract](contracts/trakt.json) and the [generated client](src/generated/api.ts) together. `pnpm run build` compiles the checked-in source directly. The npm tarball includes JavaScript and declarations under `dist/`. Consumers import `createTrakt` from the package root and need no generator. The [consumer fixture](fixtures/consumer.ts) verifies this in a clean project without Orval or local type aliases.

## Contract review

Run `pnpm run update:contract` to refresh the selected operations, security schemes and hosts. A missing or duplicate operation ID requires manual review. Run `pnpm run generate` after a contract, alias or generator change. Review both diffs and commit them together. `pnpm run check:generated` regenerates twice in temporary storage and fails on inconsistent or stale output. It leaves the working tree unchanged.

The weekly and manual workflows [check for breaking changes](https://github.com/oasdiff/oasdiff-action), regenerate the client and test intercepted HTTP. The draft PR job receives only the contract and generated TypeScript. Enable GitHub Actions pull request creation in repository settings for that job. Nothing merges or publishes automatically.

## Release

Run **Release** manually from `main`. Leave **Skip npm publish** checked for a GitHub-only release. The [shared workflow](https://github.com/dvcol/ci-tools) calculates the version from Conventional Commits since the last reachable stable `vX.Y.Z` tag. A fix or performance change bumps the patch, a feature bumps the minor, and a breaking change bumps the major. With no releasable commits, the workflow stops before tagging.

The breaking rewrite after `v1.7.0` selects `2.0.0` even though the manifest already has that version. Run `pnpm run verify` and preview the changelog with `pnpm run release --release-as 2.0.0 --dry-run`. The shared workflow calls this repository's `release` script with the calculated version and reads the notes from `release:changelog`. The package tests check the packed name and version against the checkout and the exact tag in `RELEASE_REF` before the release is pushed and again before npm publication.

Before going live, replace the local overrides with tested registry dependencies. Remove the temporary source checkouts, linked generator compilation, consumer test override and `local-setup` input. Regenerate the lockfile and verify the tarball from a clean checkout. The publish workflow sets `REGISTRY_CONSUMER=true` so the isolated consumer installs the Trakt tarball without local dependency overrides.

Keep the `github` environment restricted to `main` and `npm` to `v*.*.*` tags. Manual dispatch is the only approval. Verify [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for `dvcol/trakt-http-client`, workflow `publish.yml` and environment `npm`.

For an existing trusted publisher, clear **Skip npm publish** or run **Publish** on the exact release tag. The workflow compares the tested tarball with the checkout and tag before the OIDC job publishes it publicly with provenance. Retry on that same tag only if the version is absent from npm.
