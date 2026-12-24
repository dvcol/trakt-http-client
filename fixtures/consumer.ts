import assert from 'node:assert/strict';
import { createTrakt } from '@dvcol/trakt-http-client';

const SHOW_ID = 42;
const movies = Promise.resolve(Response.json([{ watchers: 1, movie: { title: 'Preview' } }]));
const search = Promise.resolve(Response.json([{ type: 'show', show: { title: 'Preview', ids: { trakt: SHOW_ID } } }]));
const episode = Promise.resolve(Response.json({ images: { screenshot: ['images.invalid/preview.webp'] } }));
const client = createTrakt({
  clientId: 'consumer',
  redirectUri: 'https://test.invalid/callback',
  current: (): undefined => undefined,
  save: () => assert.fail('Unexpected credential rotation'),
  clear: () => assert.fail('Unexpected sign-out'),
  fetch: async (target) => {
    const url = target instanceof Request ? target.url : target.toString();
    if (url === 'https://api.trakt.tv/movies/trending?page=1&limit=20') return movies;
    if (url === 'https://api.trakt.tv/search/show?query=Preview') return search;
    assert.equal(url, 'https://api.trakt.tv/shows/42/seasons/0/episodes/1?extended=full%2Cimages');
    return episode;
  },
});

assert.throws(() => import.meta.resolve('orval'), { code: 'ERR_MODULE_NOT_FOUND' });
const trending = await client.movies.trending({ page: 1, limit: 20 });
assert.equal(trending.data[0]?.movie?.title, 'Preview');
const page = await client.search.query('show', { query: 'Preview' });
const id = page.data[0]?.show?.ids.trakt;
assert.equal(id, SHOW_ID);
const special = await client.episodes.summary({ showId: String(id), season: 0, episode: 1 }, { extended: 'full,images' });
assert.equal(special.data.images?.screenshot[0], 'images.invalid/preview.webp');
