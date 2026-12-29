# Trakt contract corrections

`pnpm run update:contract` records the [public document](https://developer.trakt.tv/openapi.json) with prose removed. Keep that file comparable to upstream. [Generation](../scripts/generate.ts) applies [route corrections](../scripts/corrections.ts) in memory before the exact decimal ID conversions. Every derived GET inherits its source response, authorization and query parameters. Existing writes on the same path remain intact.

## Evidence and retirement

Follow [trakt/trakt-api#1124](https://github.com/trakt/trakt-api/issues/1124) for differences between the public document and the native definitions. When a fix lands, update the snapshot and native revision together, remove the corresponding correction and rerun the parity check.

The December 2026 audit compared the [native TypeScript contracts](https://github.com/trakt/trakt-api/tree/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts), the OpenAPI snapshot and [v1.7 endpoints](https://github.com/dvcol/trakt-http-client/tree/v1.7.0/lib/api/endpoints). The deployed v1 app returned both versions of Fargo in one search and displayed watchlist and history entries. The remaining variants are based on declarations and intercepted HTTP tests. They have not all been exercised against a live account.

| Area | Evidence and correction | Remove when upstream provides |
| --- | --- | --- |
| Search, exact search and trending | The [native factory](https://github.com/trakt/trakt-api/blob/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/search/schema/request/searchTypeParamFactory.ts) accepts combinations but emits the individual enum members. Expand each bounded enum into distinct comma-separated selections in caller order. Restore the [v1 text search](https://github.com/dvcol/trakt-http-client/blob/v1.7.0/lib/api/endpoints/search.endpoint.ts#L38-L62) query filter `fields`. | A generated mixed search type and the query parameter. |
| Page sizes | The [native limitless query](https://github.com/trakt/trakt-api/blob/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/_internal/request/limitlessQuerySchema.ts) accepts integers and `all` but emits only a string. Accept numeric page sizes while keeping existing string callers working. | Native integer and string union for `limit`. |
| Sync | [V1](https://github.com/dvcol/trakt-http-client/blob/v1.7.0/lib/api/endpoints/sync.endpoint.ts) allows omitted trailing segments. Add `All` and `ByType` for history, ratings, favorites and watchlist. The last two also support `Sorted` without a direction. The sync history variants return raw pages so consumers can detect repeated plays. | Separate GET paths for the shorter forms. |
| Personal and public lists | [User endpoints](https://github.com/dvcol/trakt-http-client/blob/v1.7.0/lib/api/endpoints/users.endpoint.ts) allow watchlist filters, ratings without a score and a personal list with an optional `type` query. [Public lists](https://github.com/dvcol/trakt-http-client/blob/v1.7.0/lib/api/endpoints/lists.endpoint.ts#L179-L195) accept an optional type segment. | Corresponding path and query declarations. |
| Default order | Native [watchlist](https://github.com/trakt/trakt-api/blob/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/users/subroutes/watchlist.ts) and [favorites](https://github.com/trakt/trakt-api/blob/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/users/subroutes/favorites.ts) allow absent sort. Pass `null` to omit a comment sort. For other sorts use explicit `Default` methods because [OpenAPI requires path parameters](https://spec.openapis.org/oas/v3.0.2.html#parameter-object). | GET paths without the final sort segment. |

Calendar target parameters already cover both v1 scopes. Translation paths with a language suffix, saved filters and old recommendation routes have insufficient evidence for restoring a route from v1 alone. History removal already has both payloads in the contract. Its public API belongs in the account client.

## Native requests

[The OpenAPI exporter](https://github.com/trakt/trakt-api/blob/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/openapi/generateOpenApi.ts) omits body requiredness. [The input corrections](../scripts/inputs.ts) require 61 bodies, keep both optional Younify payloads and reserve the existing body argument as `undefined` on 11 bodyless methods. Remove the overlay when export preserves the native distinction.

[Extended selections](../scripts/extended.json) group the 167 affected operations by the ordered flags in the [native factory](https://github.com/trakt/trakt-api/tree/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/_internal/request/extendedQuerySchemaFactory.ts). Spaces separate flags. A comma inside a flag stays part of that selection. Generate nonempty ordered subsets for these and watch-now links until upstream publishes the literal unions. We also allow individual `full` and `images` on search and `full` on cast reads for existing callers. Use literal query values or `as const` for shared options. Keep fields widened by the native [asString helper](https://github.com/trakt/trakt-api/tree/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/_internal/z.ts) open to strings.

Pass `null` for the type on query, exact and trending searches to omit that segment. Country on releases and four watch-now routes, and reaction on comment deletion, use separate `Default` variants until the shorter routes are published. Only the search path uses literal CSV delimiters. These URL checks use intercepted fetch. The reaction description still asks for an explicit value, so prefer the explicit delete until server support for omission is confirmed.

Pass the prepared document to the [generator](../scripts/generate.ts). Use `x-omit-if-null` on nullable path fields and `x-preserve-commas` on the three search type segments. Set `nullQuery` to `empty` so explicit null sends an empty value, omission sends no key, and the text `'null'` stays text. Remove a setting when the native contract and generated requests agree without it.

## Native responses

- [Watched routes](https://github.com/trakt/trakt-api/tree/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/users/subroutes/watched.ts) declare full and minimal results for each of the same two paths. OpenAPI keeps the last operation. [The users adapter](../src/watched.ts) calls the shared typed path and checks the medium on every row. Use `watchedMovies` or `watchedShows` for full arrays. The existing `watchedMinimalMovies` and `watchedMinimalShows` return records and require `extended: 'min'`.
- [Response corrections](../scripts/responses.ts) narrow only the 15 literal null markers to a nullable singleton enum. This removes stray strings from episode unions and leaves real nullable timestamps alone. The [reaction summary](https://github.com/trakt/trakt-api/tree/638f3e8538d665e9b81c6b4a0e08ede20d27b808/projects/api/src/contracts/_internal/response/reactionsResponseSchema.ts) is a partial record keyed by the reaction enum. Recover those keys from the shared path parameter.
- The exporter encodes undefined responses as empty schemas. Mark only top-level empty JSON response schemas and the verified bodyless requests with `x-undefined`. Restore `undefined` for the 116 declared statuses and the derived reaction delete. Errors still reject with `HttpError`. Retire these corrections when the generated declarations agree with the native variants, keys, literal nulls and empty payloads without them.

## Checking parity

The [native revision](native-revision) pins a reviewed checkout of [trakt/trakt-api](https://github.com/trakt/trakt-api). From the SDK root, with the pinned SDK tools and Bun 1.4.4 available, create the reference checkout once and repeat the remaining commands for each revision.

```sh
git clone --no-checkout https://github.com/trakt/trakt-api.git .local/trakt-api
git -C .local/trakt-api fetch origin master
git -C .local/trakt-api checkout --detach "$(cat contracts/native-revision)"
(cd .local/trakt-api && bun install --ignore-scripts --frozen-lockfile --filter @trakt/api --filter @trakt/openapi)
pnpm run check:generated
pnpm run check:parity
```

[The parity check](../scripts/parity.ts) runs the pinned upstream exporter and compares its normalized document with the tracked snapshot. It also walks the original router independently. The current 342 native declarations map to 340 exported operations and 446 native response statuses including errors. It checks request positions, arity, status unions and payloads for all 29 derived routes too. Each variant records its original operation ID. The parity check accepts a shorter URL through a nullable parameter only when the generator also omits that segment. The two full watched reads are checked through the public SDK.

The generated `.local/parity.ts` pairs native Zod output types with SDK parameters and responses. A failing assertion names the method and zero-based argument or HTTP status. Check nested objects, unions, arrays, records, optional fields and literal nulls in the indicated types. [Type comparisons](../scripts/parity-types.ts) account for exact decimal IDs, search ordering and fields, the documented extended values, string page sizes and equivalent certification branches. Wire tests cover serialization separately. The check covers declarations. Live behavior, validation refinements and provider availability still need separate testing.

Pull requests and main use the pinned reference. Weekly and manual builds also compare the reference sources with upstream master without executing unreviewed updates. For drift, review the native diff, update the revision and snapshot together, rerun generation and both checks, then remove superseded exceptions. Review any new duplicate operation explicitly. The checkout and generated assertions stay out of the tarball.

## Updating

1. Run `pnpm run update:contract` and review snapshot changes. Only add an exception with specific evidence and a regression case in [corrections.test.ts](../test/unit/corrections.test.ts).
2. Run `pnpm run generate`. A conflicting GET, changed path parameters, missing source or unexpected search enum needs review. Remove any superseded correction and keep the public name through [operation aliases](../scripts/operations.ts) if needed.
3. Review both generated diffs with `git diff --histogram`. Run `pnpm run check:generated` and the affected tests before committing the snapshot and client together.
