import { describe, expect, it } from 'vitest';
import { captured, fixture, GRANT } from './fixture.ts';

const MOVIE = { type: 'movies', id: '17' };
const FIRST = '9007199254740992';
const SECOND = '9007199254740993';

function play(id: string, day: string): string {
  return `{"id":${id},"type":"movie","action":"watch","watched_at":"2020-06-${day}T08:00:00Z","movie":{"ids":{"trakt":17}}}`;
}

describe('history', () => {
  it('keeps distinct plays past the safe integer range and removes only selected IDs', async () => {
    expect.assertions(4);
    const { client, request } = fixture();
    const page = `[${play(FIRST, '11')},${play(SECOND, '12')},${play(FIRST, '11')}]`;
    request.mockResolvedValueOnce(new Response(page)).mockResolvedValueOnce(Response.json({ deleted: { movies: 2 } }));
    const { data } = await client.history.list(MOVIE, { page: 1, limit: 20 });
    expect(data.map((entry) => entry.id)).toStrictEqual([FIRST, SECOND]);
    expect(captured(request, 0).url).toBe('https://api.trakt.tv/sync/history/movies/17?page=1&limit=20');
    await client.history.remove(data.map((entry) => entry.id));
    expect(captured(request, 1).body).toBe(`{"ids":[${FIRST},${SECOND}]}`);
    expect(captured(request, 1).url).toBe('https://api.trakt.tv/sync/history/remove');
  });

  it.each([[], [FIRST, FIRST], ['1,2'], ['9223372036854775808'], ['01']].map((ids) => ({ ids })))(
    'rejects invalid selection $ids before calling the API',
    async ({ ids }) => {
      expect.assertions(2);
      const { client, request } = fixture();
      await expect(client.history.remove(ids)).rejects.toThrow(TypeError);
      expect(request).not.toHaveBeenCalled();
    },
  );

  it('preserves adjacent history IDs and numeric title keys on generated user routes', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(new Response(`[${play(FIRST, '11')},${play(SECOND, '12')}]`));
    const page = await client.users.historyMovies('me');
    const ids: string[] = page.data.map((entry) => entry.id);
    expect(ids).toStrictEqual([FIRST, SECOND]);
    expect(page.data[0]?.movie.ids.trakt).toBe(17);
  });

  it('refuses different titles claiming the same viewing', async () => {
    expect.assertions(1);
    const { client, request } = fixture();
    const entry = play(FIRST, '11');
    request.mockResolvedValueOnce(new Response(`[${entry},${entry.replace('"trakt":17', '"trakt":18')}]`));
    await expect(client.history.list(MOVIE)).rejects.toThrow('Conflicting history entries');
  });

  it('rejects inconsistent history entries', async () => {
    expect.assertions(1);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(new Response(`[${play(FIRST, '11')},${play(FIRST, '12')}]`));
    await expect(client.history.list(MOVIE)).rejects.toThrow('Conflicting history entries');
  });
});

const MOVIES = Array.from({ length: 20 }, (_unused, index) => ({ watchers: 2, movie: { title: `Movie ${index}` } }));

describe('movie lists', () => {
  it('renders twenty rows with missing artwork in one call and leaves repeat reads uncached', async () => {
    expect.assertions(6);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json(MOVIES, { headers: { 'X-Pagination-Page': '2' } })).mockResolvedValueOnce(Response.json([]));
    const page = await client.movies.trending({ page: 2, limit: 20 });
    expect(page.data).toStrictEqual(MOVIES);
    expect(page.headers.get('X-Pagination-Page')).toBe('2');
    expect(captured(request, 0).url).toBe('https://api.trakt.tv/movies/trending?page=2&limit=20');
    expect(request).toHaveBeenCalledTimes(1);
    await expect(client.movies.trending({ page: 2, limit: 20 })).resolves.toMatchObject({ data: [] });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('sends account credentials only to the API host', async () => {
    expect.assertions(2);
    const { client, request, save } = fixture();
    await save(GRANT);
    request.mockResolvedValueOnce(Response.json([]));
    await client.movies.trending();
    const { headers, url } = captured(request, 0);
    expect(url).toBe('https://api.trakt.tv/movies/trending');
    expect(Object.fromEntries(headers)).toMatchObject({ authorization: 'Bearer fresh', 'trakt-api-key': 'app', 'trakt-api-version': '2' });
  });

  it('propagates caller cancellation to the HTTP request', async () => {
    expect.assertions(1);
    const { client, request } = fixture();
    const controller = new AbortController();
    request.mockResolvedValueOnce(Response.json([]));
    await client.movies.trending({}, { signal: controller.signal });
    controller.abort();
    expect(request.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });
});
