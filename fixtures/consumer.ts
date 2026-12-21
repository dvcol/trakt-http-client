import assert from 'node:assert/strict';
import { createTrakt } from '@dvcol/trakt-http-client';

const trending = Promise.resolve(Response.json([{ watchers: 1, movie: { title: 'Preview' } }]));
const client = createTrakt({
  clientId: 'consumer',
  redirectUri: 'https://test.invalid/callback',
  current: (): undefined => undefined,
  save: () => assert.fail('Unexpected credential rotation'),
  clear: () => assert.fail('Unexpected sign-out'),
  fetch: async (target) => {
    assert.equal(target instanceof Request ? target.url : target.toString(), 'https://api.trakt.tv/movies/trending?page=1&limit=20');
    return trending;
  },
});

assert.throws(() => import.meta.resolve('orval'), { code: 'ERR_MODULE_NOT_FOUND' });
const page = await client.movies.trending({ page: 1, limit: 20 });
assert.equal(page.data[0]?.movie?.title, 'Preview');
