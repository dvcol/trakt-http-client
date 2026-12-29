import assert from 'node:assert/strict';
import type { TraktRenewal } from '@dvcol/trakt-http-client';
import { createTrakt, refreshTraktGrant } from '@dvcol/trakt-http-client';

const NO_CONTENT = 204;
const SHOW_ID = 42;
const PLAYBACK_ID = '9007199254740993';
const DATE = '2026-10-19T13:00:00Z';
const WATCHED = {
  plays: 1,
  last_watched_at: DATE,
  last_updated_at: DATE,
  show: { ids: { slug: 'preview', trakt: SHOW_ID }, title: 'Preview', aired_episodes: 1 },
};
const movies = Promise.resolve(Response.json([{ watchers: 1, movie: { title: 'Preview' } }]));
const search = Promise.resolve(Response.json([{ type: 'show', show: { title: 'Preview', ids: { trakt: SHOW_ID } } }]));
const episode = Promise.resolve(Response.json({ images: { screenshot: ['images.invalid/preview.webp'] } }));
function deleted(url: string): Response {
  assert.equal(url, `https://api.trakt.tv/sync/playback/${PLAYBACK_ID}`);
  return new Response(undefined, { status: NO_CONTENT });
}
const client = createTrakt({
  clientId: 'consumer',
  redirectUri: 'https://test.invalid/callback',
  current: (): undefined => undefined,
  save: () => assert.fail('Unexpected credential rotation'),
  clear: () => assert.fail('Unexpected sign-out'),
  fetch: async (target, init) => {
    const url = target instanceof Request ? target.url : target.toString();
    if (url === 'https://api.trakt.tv/sync/playback/movies') return new Response(`[{"id":${PLAYBACK_ID}}]`);
    if (init?.method === 'DELETE') return deleted(url);
    if (url === 'https://api.trakt.tv/users/me/watched/shows') return Response.json([WATCHED]);
    if (url === 'https://api.trakt.tv/users/me/lists/2/items?limit=25') return Response.json([]);
    if (url === 'https://api.trakt.tv/movies/trending?page=1&limit=20') return movies;
    if (url === 'https://api.trakt.tv/search/show,movie?query=Preview') return search;
    assert.equal(url, 'https://api.trakt.tv/shows/42/seasons/0/episodes/1?extended=full%2Cimages');
    return episode;
  },
});

assert.throws(() => import.meta.resolve('orval'), { code: 'ERR_MODULE_NOT_FOUND' });
const rotation = Promise.resolve(Response.json({ access_token: 'fresh', refresh_token: 'rotated', created_at: 1_700_000_000, expires_in: 3600 }));
const renewal: TraktRenewal = await refreshTraktGrant({
  clientId: 'consumer',
  redirectUri: 'https://test.invalid/callback',
  refreshToken: 'old',
  fetch: async () => rotation,
});
assert.equal(renewal.refresh_token, 'rotated');
await client.users.listsListItems('me', '2', { limit: 25 });
const trending = await client.movies.trending({ page: 1, limit: 20 });
assert.equal(trending.data[0]?.movie?.title, 'Preview');
const page = await client.search.query('show,movie', { query: 'Preview' });
const id = page.data[0]?.show?.ids.trakt;
assert.equal(id, SHOW_ID);
const special = await client.shows.episodeSummary(String(id), 0, 1, { extended: 'full,images' });
assert.equal(special.data.images?.screenshot[0], 'images.invalid/preview.webp');
const progress = await client.sync.progressMovies();
const [playback] = progress.data;
assert.ok(playback);
const removed = await client.sync.progressDropMovie(playback.id);
assert.equal(removed.status, NO_CONTENT);
const empty: undefined = removed.data;
assert.equal(empty, undefined);
const watched = await client.users.watchedShows('me');
assert.equal(watched.data[0]?.show.title, 'Preview');

// Compile against the installed declarations without performing any writes.
type Watchlist = Parameters<typeof client.sync.watchlistAdd>;
type Follow = Parameters<typeof client.users.follow>;
type WatchNow = Parameters<typeof client.movies.watchnowDefault>;
const inputChecks: [Watchlist, Follow, WatchNow] = [
  // @ts-expect-error The native write requires a JSON body.
  [],
  // @ts-expect-error Bodyless requests reserve this slot for undefined.
  ['me', { unexpected: true }],
  // @ts-expect-error Watch-now links are ordered strings.
  ['4', { links: ['direct'] }],
];
assert.ok(inputChecks.length);
