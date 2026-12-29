import type { loadContract } from './normalize.ts';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { correctResponses } from './responses.ts';
import { correctInput } from './inputs.ts';

type Paths = Awaited<ReturnType<typeof loadContract>>['paths'];
type Operation = Paths[string][string];

const PARAMETER = z.looseObject({ in: z.string(), name: z.string(), schema: z.looseObject({}) });
const MIN_TYPES = 2;
const MAX_TYPES = 5;
const SEARCH_TYPES = z
  .array(z.string().regex(/^[a-z]+$/u))
  .min(MIN_TYPES)
  .max(MAX_TYPES);
const PATH_FIELD = /\{(?<name>\w+)\}/gu;

/** Keep the upstream snapshot pristine. Each exception and its removal condition is in contracts/README.md. */
function read(paths: Paths, path: string): Operation {
  const operation = paths[path]?.get;
  assert.ok(operation, `Review missing GET ${path}`);
  return operation;
}

/** V1 exposes CSV filters omitted by the two upstream parameter lists. */
function addFilter(parameters: z.infer<typeof PARAMETER>[], name: string): void {
  assert.ok(!parameters.some((parameter) => parameter.name === name), `Review upstream query filter ${name}`);
  parameters.push({ in: 'query', name, schema: { type: 'string' } });
}

/** Copy response, security and query metadata from the long form without overriding other HTTP verbs. */
function addRead(paths: Paths, path: string, operation: Operation): void {
  const methods = paths[path] ?? {};
  assert.ok(!methods.get, `Upstream now defines GET ${path}. Review ${operation.operationId}`);
  const parameters = PARAMETER.array()
    .parse(operation.parameters)
    .filter((parameter) => parameter.in !== 'path' || path.includes(`{${parameter.name}}`));
  if (operation.operationId === 'getUsersListsListItems') addFilter(parameters, 'type');
  paths[path] = { ...methods, get: { ...operation, parameters } };
}

/** OpenAPI requires every path parameter. Remove one trailing segment per entry, skipping unsupported forms. */
function variants(paths: Paths, source: string, names: (string | undefined)[]): void {
  const operation = read(paths, source);
  const fields = Array.from(source.matchAll(PATH_FIELD), (match) => match.groups?.name);
  const declared = PARAMETER.array()
    .parse(operation.parameters)
    .filter((parameter) => parameter.in === 'path')
    .map(({ name }) => name);
  // Episode watch-now declares country before season, but URL order still follows the template.
  assert.deepEqual(
    declared.toSorted((left, right) => left.localeCompare(right, 'en')),
    fields.toSorted((left, right) => String(left).localeCompare(String(right), 'en')),
    `Review GET ${source}`,
  );
  let path = source;
  for (const operationId of names) {
    const field = fields.pop();
    assert.ok(field !== undefined && path.endsWith(`/{${field}}`), `Review suffix of ${path}`);
    path = path.slice(0, path.lastIndexOf('/'));
    if (operationId !== undefined) addRead(paths, path, { ...operation, operationId });
  }
}

/** A search result page is ranked across all requested types. Preserve caller order, including v1's show,movie. */
function combinations(types: string[]): string[] {
  return types.flatMap((first) => {
    const remaining = types.filter((type) => type !== first);
    return [first, ...combinations(remaining).map((suffix) => `${first},${suffix}`)];
  });
}

function correctSearch(paths: Paths, path: string): void {
  const operation = read(paths, path);
  const parameters = PARAMETER.array().parse(operation.parameters);
  const type = parameters.find((parameter) => parameter.in === 'path' && parameter.name === 'type');
  assert.ok(type, `Review search type in ${path}`);
  const types = SEARCH_TYPES.parse(type.schema.enum);
  assert.equal(new Set(types).size, types.length, `Review repeated types in ${path}`);
  type.schema.type = 'string';
  type.schema.enum = combinations(types);
  if (path === '/search/{type}') addFilter(parameters, 'fields');
  operation.parameters = parameters;
}

function correctLists(paths: Paths): void {
  // V1 sync and list callers can omit trailing filters without choosing a default media type.
  variants(paths, '/sync/watchlist/{type}/{sort_by}/{sort_how}', ['getSyncWatchlistSorted', 'getSyncWatchlistByType', 'getSyncWatchlistAll']);
  variants(paths, '/sync/favorites/{type}/{sort_by}/{sort_how}', ['getSyncFavoritesSorted', 'getSyncFavoritesByType', 'getSyncFavoritesAll']);
  variants(paths, '/sync/ratings/{type}/{rating}', ['getSyncRatingsByType', 'getSyncRatingsAll']);
  variants(paths, '/sync/history/{type}/{id}', ['getSyncHistoryByType', 'getSyncHistoryAll']);
  variants(paths, '/lists/{id}/items/{type}/{sort_by}/{sort_how}', [undefined, 'getListsItemsByType', 'getListsItems']);
  variants(paths, '/users/{id}/lists/{list_id}/items/{type}/{sort_by}/{sort_how}', [undefined, undefined, 'getUsersListsListItems']);

  variants(paths, '/users/{id}/watchlist/{type}/{sort_by}/{sort_how}', [
    'getUsersWatchlistSorted',
    'getUsersWatchlistByType',
    'getUsersWatchlistUnfiltered',
  ]);
  variants(paths, '/users/{id}/ratings/{type}/{rating}', ['getUsersRatingsByType']);
}

function correctSort(paths: Paths): void {
  // Native ts-rest marks these sort segments optional even where the JSON parameter is non-nullable.
  for (const path of [
    '/users/{id}/watchlist/movies',
    '/users/{id}/watchlist/shows',
    '/users/{id}/watchlist/movie,show',
    '/users/{id}/favorites/movies',
    '/users/{id}/favorites/shows',
    '/users/{id}/favorites/media',
    '/users/{id}/watchlist/comments',
    '/users/{id}/favorites/comments',
    '/users/{id}/lists/{list_id}/comments',
    '/lists/{id}/comments',
    '/movies/{id}/comments',
    '/shows/{id}/comments',
    '/shows/{id}/seasons/{season}/comments',
    '/shows/{id}/seasons/{season}/episodes/{episode}/comments',
  ]) {
    const source = `${path}/{sort}`;
    variants(paths, source, [`${read(paths, source).operationId}Default`]);
  }
}

const LIMITLESS = new Set([
  'getCommentsReactionsAll',
  'getCommentsRecent',
  'getCommentsTrending',
  'getCommentsUpdates',
  'getListsComments',
  'getMoviesComments',
  'getShowsComments',
  'getShowsSeasonComments',
  'getShowsEpisodeComments',
  'getSmart_listsItems',
  'getSmart_listsTypedSorted',
  'getUsersLikes',
  'getUsersReactionsComments',
  ...['TypedSorted', 'Movie', 'Media', 'All', 'Show'].flatMap((suffix) => [`getListsItems${suffix}`, `getUsersListsListItems${suffix}`]),
]);

/** Native limitlessQuerySchema flattens integer | 'all' to string. Preserve existing string callers too. */
function correctLimit(get: Operation): void {
  const parameters = PARAMETER.array().parse(get.parameters);
  const limit = parameters.find((parameter) => parameter.in === 'query' && parameter.name === 'limit');
  assert.ok(limit, `Review limit in ${get.operationId}`);
  assert.deepEqual(limit.schema, { type: 'string', nullable: true }, `Review limit in ${get.operationId}`);
  limit.schema = { nullable: true, oneOf: [{ type: 'integer' }, { type: 'string' }] };
  get.parameters = parameters;
}

function correctLimits(paths: Paths): void {
  const remaining = new Set(LIMITLESS);
  for (const { get } of Object.values(paths)) {
    if (get && remaining.delete(get.operationId)) correctLimit(get);
  }
  assert.equal(remaining.size, 0, `Review missing limits for ${[...remaining].join(', ')}`);
}

/** The exact search suffix follows the optional type, unlike the other trailing fields. */
function correctOptionalPaths(paths: Paths): void {
  for (const path of [
    '/movies/{id}/releases',
    '/movies/{id}/watchnow',
    '/shows/{id}/watchnow',
    '/shows/{id}/seasons/{season}/episodes/{episode}/watchnow',
    '/episodes/{id}/watchnow',
  ]) {
    const source = `${path}/{country}`;
    variants(paths, source, [`${read(paths, source).operationId}Default`]);
  }
  variants(paths, '/search/{type}', ['getSearchQueryDefault']);
  variants(paths, '/search/recent_by_id/global/{type}', ['getSearchTrendingDefault']);
  addRead(paths, '/search/exact', { ...read(paths, '/search/{type}/exact'), operationId: 'getSearchExactDefault' });
}

/** Keep removal without a reaction a distinct, explicit method. Never fall back on a missing argument. */
function correctReaction(paths: Paths): void {
  const path = '/comments/{id}/reactions';
  const source = paths[`${path}/{reaction_type}`]?.delete;
  assert.ok(source && !paths[path]?.delete, 'Review comment reaction paths');
  const parameters = PARAMETER.array().parse(source.parameters);
  assert.deepEqual(
    parameters.filter((parameter) => parameter.in === 'path').map(({ name }) => name),
    ['id', 'reaction_type'],
  );
  paths[path] = {
    ...paths[path],
    delete: {
      ...source,
      operationId: 'deleteCommentsReactionsRemoveDefault',
      parameters: parameters.filter((parameter) => parameter.name !== 'reaction_type'),
    },
  };
}

/** Correct the original operations first so every variant inherits the same input contract. */
function correctRoutes(paths: Paths): void {
  for (const methods of Object.values(paths)) for (const operation of Object.values(methods)) correctInput(operation);
  correctResponses(paths);
  correctSearch(paths, '/search/{type}');
  correctSearch(paths, '/search/{type}/exact');
  correctSearch(paths, '/search/recent_by_id/global/{type}');

  correctLimits(paths);
  correctLists(paths);
  correctSort(paths);
  correctOptionalPaths(paths);
  correctReaction(paths);
}

export { correctRoutes };
export { emptyResponses } from './responses.ts';
export { nativeUrls } from './urls.ts';
export { emptyBodies } from './inputs.ts';
