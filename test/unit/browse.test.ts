import { describe, expect, it } from 'vitest';
import { HttpError } from '../../src/index.ts';
import { captured, fixture, GRANT } from './fixture.ts';

const FULL = { extended: 'full,images' };
const HEADERS = { 'X-Pagination-Page-Count': '5' };
const MOVIES = [
  { type: 'movie', score: 9, movie: { title: 'Tide & Time', year: 1998, ids: { trakt: 41 } } },
  { type: 'movie', score: 8, movie: { title: 'Tide & Time', ids: { trakt: 42 } } },
];

describe('title search', () => {
  it('preserves both IDs and paging metadata without fetching details for every match', async () => {
    expect.assertions(5);
    const { client, request, save } = fixture();
    await save(GRANT);
    request.mockResolvedValueOnce(Response.json(MOVIES, { headers: HEADERS }));
    const result = await client.search.query('movie', { query: 'Tide & Time', page: 2, limit: 2, extended: 'images' });
    expect(captured(request, 0).url).toBe('https://api.trakt.tv/search/movie?query=Tide+%26+Time&page=2&limit=2&extended=images');
    expect(captured(request, 0).headers.get('Authorization')).toBe('Bearer fresh');
    expect(result.headers.get('x-pagination-page-count')).toBe('5');
    expect(result.data).toStrictEqual(MOVIES);
    expect(request).toHaveBeenCalledOnce();
  });

  it('returns person IDs independently of an empty show search', async () => {
    expect.assertions(3);
    const { client, request } = fixture();
    const person = { name: 'Lou', ids: { trakt: 92 } };
    request.mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json([{ type: 'person', score: 1, person }]));
    const query = { query: 'Lou' };
    await expect(client.search.query('show', query)).resolves.toMatchObject({ data: [] });
    const people = await client.search.query('person', query);
    expect(captured(request, 1).url).toBe('https://api.trakt.tv/search/person?query=Lou');
    expect(people.data[0]?.person?.ids.trakt).toBe(92);
  });

  it('exposes denied reads as HTTP errors and never retries them', async () => {
    expect.assertions(3);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(new Response(undefined, { status: 403 }));
    const search = client.search.query('movie', { query: 'Preview' });
    await expect(search).rejects.toBeInstanceOf(HttpError);
    await expect(search).rejects.toMatchObject({ response: { status: 403 } });
    expect(request).toHaveBeenCalledOnce();
  });
});

const TARGET = { showId: '13', season: 0 };
const SEASON = { ids: { trakt: 21 }, number: 0 };
const EPISODE = { ids: { trakt: 55 }, number: 3, season: 0, images: { screenshot: ['images.invalid/special.webp'] } };

describe('series navigation', () => {
  it('lists specials by parent show and preserves the season ID', async () => {
    expect.assertions(3);
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json({ title: 'Preview' })).mockResolvedValueOnce(Response.json([SEASON]));
    const show = await client.shows.summary('13', FULL);
    const seasons = await client.shows.seasons('13', FULL);
    expect(show.data.title).toBe('Preview');
    expect(seasons.data).toStrictEqual([SEASON]);
    expect(request.mock.calls.map((_call, index) => captured(request, index).url)).toStrictEqual([
      'https://api.trakt.tv/shows/13?extended=full%2Cimages',
      'https://api.trakt.tv/shows/13/seasons?extended=full%2Cimages',
    ]);
  });

  it('uses the season number for specials, preserving episode IDs and artwork', async () => {
    expect.assertions(4);
    const { client, request } = fixture();
    request
      .mockResolvedValueOnce(Response.json(SEASON))
      .mockResolvedValueOnce(Response.json([EPISODE]))
      .mockResolvedValueOnce(Response.json(EPISODE));
    const special = await client.seasons.summary(TARGET, FULL);
    const list = await client.seasons.episodes(TARGET, FULL);
    const detail = await client.episodes.summary({ ...TARGET, episode: 3 }, FULL);
    expect(special.data.ids.trakt).toBe(21);
    expect(list.data[0]?.ids.trakt).toBe(55);
    expect(detail.data.images?.screenshot).toStrictEqual(['images.invalid/special.webp']);
    expect(request.mock.calls.map((_call, index) => captured(request, index).url)).toStrictEqual([
      'https://api.trakt.tv/shows/13/seasons/0/info?extended=full%2Cimages',
      'https://api.trakt.tv/shows/13/seasons/0?extended=full%2Cimages',
      'https://api.trakt.tv/shows/13/seasons/0/episodes/3?extended=full%2Cimages',
    ]);
  });

  it('honors cancellation before fetching an episode', async () => {
    expect.assertions(2);
    const { client, request } = fixture();
    const signal = AbortSignal.abort();
    await expect(client.episodes.summary({ ...TARGET, episode: 3 }, FULL, { signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(request).not.toHaveBeenCalled();
  });
});
