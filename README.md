# Trakt HTTP client

Version 2 is an ESM client for Node 26 and modern browsers. It exports `createTrakt` from `@dvcol/trakt-http-client` and generates every operation in the [Trakt OpenAPI contract](https://developer.trakt.tv/openapi.json) through [open-api-fetch-client](https://github.com/dvcol/open-api-fetch-client).

## Migrating from 1.x

The old client classes, CommonJS build and deep imports are gone. Use the root import and the account callbacks below. Numeric response fields named `id` are decimal strings so adjacent 64-bit values stay distinct. Pass playback and sync IDs straight from the response to the corresponding path methods, including `sync.progressDropMovie` and `users.syncsUndo`. Use these same strings for history notes (`attached_to.id`) and item reordering (`rank`) in personal lists, favorites and the watchlist. The client sends exact integer tokens. Converting them to numbers can target a different record. Media keys such as `ids.trakt` remain numbers.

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
- API methods return data, headers and status. Rejected authenticated reads share an in-flight refresh. Writes are never replayed. Each viewing has an exact decimal string ID. Pass only selected viewing IDs to `history.removePlays(ids)`. The existing `history.remove(ids)` calls the same method.
- There is no response cache. Supply a common `RateLimit` for separate clients that share a [rate limit](https://developer.trakt.tv/docs/rate-limiting). Keep title freshness, account activity and artwork caches in the consuming application.
- For API failures, catch `HttpError` from the package root and inspect `error.response.status`. Rate-limited reads retry within the client's existing limits. OAuth errors remain separate.

## Search and browse

Use `client.search.query('show,movie', { query: 'Fargo' })` for one mixed page with server ranking. Use `sync.watchlistAll()`, `sync.ratingsByType('movies')` and `sync.historyAll({ page: 1 })` when filters are absent. The [contract corrections](https://github.com/dvcol/trakt-http-client/blob/main/contracts/README.md) list the supported shorter paths. Keep the type and `ids.trakt` together when selecting a result. A title, date or result position alone cannot distinguish remakes. Read pagination from the response headers. A person result has a name and a separate Trakt ID.

```ts
const params = { query: 'Preview', page: 1, limit: 10, extended: 'images' } as const;
const page = await client.search.query('show', params, { signal });
const pages = page.headers.get('X-Pagination-Page-Count');
const people = await client.search.query('person', { query: 'Alex' }, { signal });
```

For a selected show, use its ID throughout. Season and episode paths take **numbers within the show**, including season zero for specials. Keep each returned Trakt ID for actions on that specific record. List calls include the requested extended data without a second call per row.

```ts
const details = { extended: 'full,images' } as const;
const show = await client.shows.summary(showId, details, { signal });
const seasons = await client.shows.seasons(showId, details, { signal });
const season = await client.shows.seasonInfo(showId, seasonNumber, details, { signal });
const episodes = await client.shows.seasonEpisodes(showId, seasonNumber, details, { signal });
const episode = await client.shows.episodeSummary(showId, seasonNumber, episodeNumber, details, { signal });
```

Movie search uses `client.search.query('movie', params)` and `client.movies.summary(movieId, details)`. Treat missing years, artwork and descriptions as normal. Consumers choose which images to retrieve and cache.

## Full-page sign-in

By default, the PKCE verifier lives in the client instance. For a browser redirect, pass an `OAuthAttemptStore` as `attempts` on both pages. The application owns the storage. The SDK generates the verifier and state, binds them to the client and redirect URI, and rejects malformed, future or expired attempts after 15 minutes. It uses Web Crypto for randomness and portable SHA-256 to keep `authorize()` synchronous.

For same-tab navigation, a consumer can use a tab-scoped slot. The example uses JavaScript.

```js
const key = JSON.stringify(['trakt.pkce', clientId, redirectUri]);
const attempts = {
  save(attempt) {
    sessionStorage.setItem(key, JSON.stringify(attempt));
  },
  consume(state) {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    let attempt;
    try {
      attempt = JSON.parse(raw);
    } catch {
      sessionStorage.removeItem(key);
      return;
    }
    if (attempt?.state !== state) return;
    sessionStorage.removeItem(key);
    return attempt;
  },
  clear() {
    sessionStorage.removeItem(key);
  },
};

const client = createTrakt({ clientId, redirectUri, current, save, clear, attempts });
```

Save, consume and clear the single attempt synchronously. Replace the old attempt on every login. Consume a matching state once before returning it. Handle storage failures, cancel stale exchanges via the caller signal and never log the slot contents. A different window or extension process needs its own handoff and a single owner. Keep grants separate, hydrate `current()` before use, and serialize durable writes and refreshes across contexts. The SDK never chooses a storage backend or changes browser globals.

Applications already coordinating refresh and sign-out can use `createTraktApi({ clientId, session })` for data methods only. Supply `getToken()`, `getSignal()` and `refresh()`. Abort the account signal on sign-out or replacement. Finish installing a rotated grant before resolving refresh. A custom `decode` must preserve the original numeric tokens of standalone IDs.

For a host-managed session, call `refreshTraktGrant({ clientId, redirectUri, refreshToken, signal })` inside the account's refresh lock. Read the latest token after acquiring the lock. Save both returned tokens and their lifetime before releasing it. The operation makes one OAuth request and has no storage or retry policy. A response can omit `scope` or `token_type` in the returned `TraktRenewal`. Preserve the replacement pair without guessing missing fields. Both flows reject blank tokens and require positive integer seconds for `created_at` and `expires_in` before saving. The regular `client.oauth.refresh()` still requires a complete grant and shares in-flight work. Cancel individual waiters separately from the account exchange.

Browser builds require Fetch, Web Crypto, `AbortSignal.any`, `AbortSignal.throwIfAborted`, `Promise.withResolvers`, JSON parse source context and `JSON.rawJSON` for exact IDs. Check these capabilities on older devices. Browser support does not change the provider's CORS or redirect policy.

## Removing history

Use `history.removePlays(['9007199254740993'])` for one recorded play. This leaves other plays of that title alone.

**`history.removeTitles({ movies: [{ ids: { trakt: 17 } }] })` removes every play of the selected movie.** Choose exactly one of `movies`, `shows`, `seasons` or `episodes` and provide distinct positive Trakt media IDs. Selecting a show includes all its episodes. To target specific episodes use their IDs directly. The client rejects mixed selections and nested filters before sending a request.

## Development

Use Node from `.node-version` and pnpm from `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run verify
```

Git tracks the [normalized contract](contracts/trakt.json) and the [generated client](src/generated/api.ts) together. `pnpm run build` compiles the checked-in source directly. The npm tarball includes JavaScript and declarations under `dist/`. Consumers import `createTrakt` from the package root and need no generator. The [consumer fixture](fixtures/consumer.ts) verifies this in a clean project without Orval or local type aliases.

## Contract review

Generation and [native parity checks](contracts/README.md#checking-parity) use the same release of `@dvcol/open-api-fetch-client` as the transport. Only the build scripts import its `/generate` entry point. When upgrading it, run `pnpm run check:generated`, `pnpm run check:parity` and `pnpm run verify:package`.

Run `pnpm run update:contract` to refresh all paths, security schemes and hosts. The generator groups operations by their first tag and shortens repeated prefixes. For example, `getShowsSeasonInfo` becomes `shows.seasonInfo`. Only the existing `history.list`, `history.add` and `history.remove` names need aliases. The OAuth facade owns the separate authentication host. The Fetch transport combines account and caller cancellation for every data method. A missing or duplicate operation ID requires manual review. Run `pnpm run generate` after a contract, alias or generator change. Review both diffs and commit them together. `pnpm run check:generated` regenerates twice in temporary storage and fails on inconsistent or stale output. It leaves the working tree unchanged.

The weekly and manual workflows [check for breaking changes](https://github.com/oasdiff/oasdiff-action), regenerate the client and test intercepted HTTP. The draft PR job receives only the contract and generated TypeScript. Enable GitHub Actions pull request creation in repository settings for that job. Nothing merges or publishes automatically.

## Release

Run **Release** manually from `main`. Leave **Skip npm publish** checked for a GitHub-only release. The [shared workflow](https://github.com/dvcol/ci-tools) calculates the version from Conventional Commits since the last reachable stable `vX.Y.Z` tag. A fix or performance change bumps the patch, a feature bumps the minor, and a breaking change bumps the major. With no releasable commits, the workflow stops before tagging.

The breaking rewrite after `v1.7.0` selects `2.0.0` even though the manifest already has that version. Run `pnpm run verify` and preview the changelog with `pnpm run release --release-as 2.0.0 --dry-run`. The shared workflow calls this repository's `release` script with the calculated version and reads the notes from `release:changelog`. The package tests check the packed name and version against the checkout and the exact tag in `RELEASE_REF` before the release is pushed and again before npm publication.

Keep the `github` environment restricted to `main` and `npm` to `v*.*.*` tags. Manual dispatch is the only approval. Verify [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for `dvcol/trakt-http-client`, workflow `publish.yml` and environment `npm`.

For an existing trusted publisher, clear **Skip npm publish** or run **Publish** on the exact release tag. The workflow compares the tested tarball with the checkout and tag before the OIDC job publishes it publicly with provenance. Retry on that same tag only if the version is absent from npm.
