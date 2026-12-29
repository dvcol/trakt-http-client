import { describe, expect, it } from 'vitest';
import { captured, fixture, GRANT } from './fixture.ts';

const MOVIE = { type: 'movies', id: '17' };
const FIRST = '9007199254740992';
const SECOND = '9007199254740993';

function play(id: string, day: string): string {
  return `{"id":${id},"type":"movie","action":"watch","watched_at":"2020-06-${day}T08:00:00Z","movie":{"ids":{"trakt":17}}}`;
}

it.each([{ ids: '42' }, { ids: [42] }, { ids: [{ toJSON: (): string => '42' }] }])(
  'rejects invalid history selections before serialization: %j',
  async ({ ids }) => {
    expect.assertions(2);
    const { client, request } = fixture();
    // @ts-expect-error Verify the public type and the runtime guard for untyped JavaScript callers.
    await expect(client.history.remove(ids)).rejects.toThrow(TypeError);
    expect(request).not.toHaveBeenCalled();
  },
);

describe('history removal scope', () => {
  it('keeps the original and explicit play methods on the same exact-ID path', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json({}));
    expect(client.history.removePlays).toBe(client.history.remove);
    await client.history.removePlays([SECOND]);
    expect(captured(request, 0).body).toBe(`{"ids":[${SECOND}]}`);
  });

  it.each([
    { movies: [{ ids: { trakt: 17 } }] },
    { shows: [{ ids: { trakt: 7 } }] },
    { seasons: [{ ids: { trakt: 18 } }] },
    { episodes: [{ ids: { trakt: 13 } }] },
  ])('removes titles using the explicit media group %j', async (selection) => {
    expect.assertions(3);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json({ deleted: {} }));
    await client.history.removeTitles(selection);
    expect(captured(request, 0).url).toBe('https://api.trakt.tv/sync/history/remove');
    expect(request.mock.calls[0]?.[1]?.method).toBe('POST');
    expect(captured(request, 0).body).toBe(JSON.stringify(selection));
  });

  const movie = { ids: { trakt: 17 } };
  it('rejects mixed media groups even when supplied as a variable', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    const mixed = { movies: [movie], shows: [movie] };
    // @ts-expect-error Title removal requires exactly one media group.
    await expect(client.history.removeTitles(mixed)).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
  it.each([
    {},
    { movies: [] },
    { movies: [movie, movie] },
    { movies: [movie], ids: [FIRST] },
    { movies: [{ ids: { trakt: 0 } }] },
    { episodes: [{ ids: { trakt: Number.MAX_SAFE_INTEGER + 1 } }] },
    { shows: [{ ...movie, seasons: [{ number: 1 }] }] },
  ])('refuses to broaden ambiguous selections %j', async (selection) => {
    expect.assertions(2);
    const { client, request } = fixture();
    // @ts-expect-error Exercise invalid JavaScript callers at the public boundary.
    await expect(client.history.removeTitles(selection)).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
});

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
});

describe('history conflicts', () => {
  it('ignores object key order but preserves nested array order for repeat plays', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    const item = { id: 17, details: { title: 'Preview', tags: ['first', 'second'] } };
    const repeated = { details: { tags: ['first', 'second'], title: 'Preview' }, id: 17 };
    request.mockResolvedValueOnce(Response.json([item, repeated]));
    const page = await client.history.list(MOVIE);
    expect(page.data).toHaveLength(1);
    repeated.details.tags.reverse();
    request.mockResolvedValueOnce(Response.json([item, repeated]));
    await expect(client.history.list(MOVIE)).rejects.toThrow('Conflicting history entries');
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

describe('exact path IDs', () => {
  it('removes the chosen playback entry without rounding its ID', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(new Response(`[{"id":${FIRST}},{"id":${SECOND}}]`)).mockResolvedValueOnce(new Response(undefined, { status: 204 }));
    const { data } = await client.sync.progressMovies();
    const entry = data.at(1);
    expect.assert(entry);
    await client.sync.progressDropMovie(entry.id);
    expect(captured(request, 1).url).toBe(`https://api.trakt.tv/sync/playback/${SECOND}`);
    expect(request.mock.calls[1]?.[1]?.method).toBe('DELETE');
  });

  it.each([
    ['syncsDetails', 'GET', ''],
    ['syncsPaused', 'GET', '/paused'],
    ['syncsSkipped', 'GET', '/skipped'],
    ['syncsUndo', 'DELETE', ''],
  ] as const)('uses the exact sync ID in %s', async (method, verb, suffix) => {
    expect.assertions(2);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(new Response(`[{"id":${SECOND}}]`)).mockResolvedValueOnce(Response.json({}));
    const { data } = await client.users.syncsList();
    const [sync] = data;
    expect.assert(sync);
    await client.users[method](sync.id);
    expect(captured(request, 1).url).toBe(`https://api.trakt.tv/users/syncs/${SECOND}${suffix}`);
    expect(request.mock.calls[1]?.[1]?.method).toBe(verb);
  });
});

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
