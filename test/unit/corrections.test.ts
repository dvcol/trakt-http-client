import assert from 'node:assert/strict';
import { expect, it } from 'vitest';
import { correctRoutes } from '../../scripts/corrections.ts';
import { loadContract } from '../../scripts/normalize.ts';
import { captured, fixture, GRANT } from './fixture.ts';

// A missing filter in the browser supplies null to the generated path parameter.
const OMIT = new URLSearchParams().get('type');
assert.ok(OMIT === null);

it('keeps mixed results in one ranked page with the original field filters', async () => {
  expect.assertions(3);
  const { client, request } = fixture();
  const results = [{ type: 'show' }, { type: 'movie' }];
  request.mockResolvedValueOnce(Response.json(results));
  const result = await client.search.query('show,movie', { query: 'Fargo', fields: 'title,overview', page: 2 });
  expect(captured(request, 0).url).toBe('https://api.trakt.tv/search/show,movie?query=Fargo&fields=title%2Coverview&page=2');
  expect(result.data).toStrictEqual(results);
  expect(request).toHaveBeenCalledOnce();
});

it('retains the original verbs and rejects a newly documented shorter GET', async () => {
  expect.assertions(3);
  const { paths } = await loadContract();
  const watchlist = paths['/sync/watchlist'];
  expect(watchlist?.post?.operationId).toBe('postSyncWatchlistAdd');
  if (!watchlist) throw new Error('Missing watchlist');
  watchlist.get = { operationId: 'nativeWatchlist', responses: {} };
  expect(() => {
    correctRoutes(paths);
  }).toThrow('Upstream now defines GET /sync/watchlist');
  expect(watchlist.get.operationId).toBe('nativeWatchlist');
});

it('preserves paging, authorization and exact play IDs on short sync paths', async () => {
  expect.assertions(4);
  const { client, request, save } = fixture();
  await save(GRANT);
  request.mockResolvedValueOnce(new Response('[{"id":9007199254740993}]', { headers: { 'X-Pagination-Page-Count': '9' } }));
  const page = await client.sync.historyAll({ page: 2, limit: 3 });
  expect(page.data[0]?.id).toBe('9007199254740993');
  expect(page.headers.get('x-pagination-page-count')).toBe('9');
  expect(captured(request, 0).url).toBe('https://api.trakt.tv/sync/history?page=2&limit=3');
  expect(captured(request, 0).headers.get('Authorization')).toBe('Bearer fresh');
});

it('omits only trailing parameters and preserves the fully specified methods', async () => {
  expect.assertions(1);
  const { client, request, save } = fixture();
  await save(GRANT);
  request.mockResolvedValue(new Response());
  await Promise.all([
    client.sync.watchlistAll({ page: 1 }),
    client.sync.watchlistByType('shows'),
    client.sync.watchlistSorted('shows', 'rank'),
    client.sync.watchlistGet('shows', 'rank', 'asc'),
    client.sync.ratingsByType('movies'),
    client.sync.favoritesAll(),
    client.sync.historyByType('episodes'),
  ]);
  expect(request.mock.calls.map(([url]) => (url instanceof Request ? url.url : url.toString()))).toStrictEqual([
    'https://api.trakt.tv/sync/watchlist?page=1',
    'https://api.trakt.tv/sync/watchlist/shows',
    'https://api.trakt.tv/sync/watchlist/shows/rank',
    'https://api.trakt.tv/sync/watchlist/shows/rank/asc',
    'https://api.trakt.tv/sync/ratings/movies',
    'https://api.trakt.tv/sync/favorites',
    'https://api.trakt.tv/sync/history/episodes',
  ]);
});

it('allows native default sort and optional list filters', async () => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValue(new Response());
  await client.users.watchlistAllDefault('me');
  await client.users.favoritesMediaDefault('me');
  await client.users.listsListItems('me', '2', { type: 'movie', limit: 25 });
  await client.lists.items('2', { limit: 'all' });
  await client.shows.episodeComments('7', 0, 1, OMIT);
  expect(request.mock.calls.map(([url]) => (url instanceof Request ? url.url : url.toString()))).toStrictEqual([
    'https://api.trakt.tv/users/me/watchlist/movie,show',
    'https://api.trakt.tv/users/me/favorites/media',
    'https://api.trakt.tv/users/me/lists/2/items?type=movie&limit=25',
    'https://api.trakt.tv/lists/2/items?limit=all',
    'https://api.trakt.tv/shows/7/seasons/0/episodes/1/comments',
  ]);
});

it('omits optional country segments without reordering episode numbers or changing link filters', async () => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValue(new Response());
  await client.movies.releasesDefault('4');
  await client.movies.watchnowDefault('4', { links: 'direct,android' });
  await client.shows.watchnowDefault('5');
  await client.shows.episodeWatchnowDefault('5', 0, 1);
  await client.episodes.watchnowDefault('6', { extended: 'streaming_ranks' });
  expect(request.mock.calls.map(([url]) => (url instanceof Request ? url.url : url.toString()))).toStrictEqual([
    'https://api.trakt.tv/movies/4/releases',
    'https://api.trakt.tv/movies/4/watchnow?links=direct%2Candroid',
    'https://api.trakt.tv/shows/5/watchnow',
    'https://api.trakt.tv/shows/5/seasons/0/episodes/1/watchnow',
    'https://api.trakt.tv/episodes/6/watchnow?extended=streaming_ranks',
  ]);
});

it('keeps search separators out of unrelated parameters and supports native omitted segments', async () => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValue(new Response());
  await client.search.query(OMIT, { query: 'a,b' });
  await client.search.exact(OMIT, { query: 'two' });
  await client.search.trending(OMIT);
  await client.search.exact('movie,show');
  await client.search.trending('shows,movies');
  await client.movies.summary('one,two');
  expect(request.mock.calls.map(([url]) => (url instanceof Request ? url.url : url.toString()))).toStrictEqual([
    'https://api.trakt.tv/search?query=a%2Cb',
    'https://api.trakt.tv/search/exact?query=two',
    'https://api.trakt.tv/search/recent_by_id/global',
    'https://api.trakt.tv/search/movie,show/exact',
    'https://api.trakt.tv/search/recent_by_id/global/shows,movies',
    'https://api.trakt.tv/movies/one%2Ctwo',
  ]);
});

it('only omits the reaction on an explicit default removal', async () => {
  expect.assertions(3);
  const { client, request, save } = fixture();
  await save(GRANT);
  request.mockResolvedValue(new Response());
  await client.comments.reactionsRemoveDefault('5');
  await client.comments.reactionsRemove('5', 'love');
  expect(captured(request, 0).url).toBe('https://api.trakt.tv/comments/5/reactions');
  expect(request.mock.calls[0]?.[1]?.method).toBe('DELETE');
  expect(captured(request, 1).url).toBe('https://api.trakt.tv/comments/5/reactions/love');
});

it('preserves the grouped search flag when combining extended options', async () => {
  expect.assertions(1);
  const { paths } = await loadContract();
  correctRoutes(paths);
  expect(paths['/search/{type}']?.get?.parameters).toContainEqual(
    expect.objectContaining({
      name: 'extended',
      schema: { type: 'string', nullable: true, enum: ['full,images', 'markdown', 'full,images,markdown', 'full', 'images'] },
    }),
  );
});

it('distinguishes native nulls from omitted values and the actual search term null', async () => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValue(new Response());
  await client.movies.comments('17', OMIT, { page: 2 });
  await client.search.query(OMIT, { query: OMIT });
  await client.search.exact(OMIT, { query: 'null' });
  await client.search.trending(OMIT);
  expect(request.mock.calls.map(([url]) => (url instanceof Request ? url.url : url.toString()))).toStrictEqual([
    'https://api.trakt.tv/movies/17/comments?page=2',
    'https://api.trakt.tv/search?query=',
    'https://api.trakt.tv/search/exact?query=null',
    'https://api.trakt.tv/search/recent_by_id/global',
  ]);
});
