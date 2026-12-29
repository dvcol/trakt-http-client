import { expect, expectTypeOf, it } from 'vitest';
import { captured, fixture } from './fixture.ts';

const DATE = '2026-10-19T13:00:00Z';
const PLAY = { plays: 2, last_watched_at: DATE, last_updated_at: DATE };

it('distinguishes full movie arrays from minimal records at the same path', async () => {
  expect.assertions(3);
  const { client, request } = fixture();
  const films = [{ ...PLAY, movie: { ids: { slug: 'arrival', trakt: 7 }, title: 'Arrival', year: 2016 } }];
  const minimal = { '7': [DATE] };
  request.mockResolvedValueOnce(Response.json(films, { headers: { 'x-test': 'preserved' } })).mockResolvedValueOnce(Response.json(minimal));
  const full = await client.users.watchedMovies('me');
  const short = await client.users.watchedMinimalMovies('me', { extended: 'min' });
  expect([full.data, full.headers.get('x-test'), short.data]).toStrictEqual([films, 'preserved', minimal]);
  expect(captured(request, 0).url).toBe('https://api.trakt.tv/users/me/watched/movies');
  expect(captured(request, 1).url).toBe('https://api.trakt.tv/users/me/watched/movies?extended=min');
});

it('forwards full show filters and rejects a different watched shape', async () => {
  expect.assertions(4);
  const { client, request } = fixture();
  const shows = [{ ...PLAY, show: { ids: { slug: 'fargo', trakt: 5 }, title: 'Fargo', aired_episodes: 10 } }];
  request.mockResolvedValueOnce(Response.json(shows)).mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json(shows));
  const full = await client.users.watchedShows('me', { extended: 'noseasons', hidden: true });
  expect(full.data).toStrictEqual(shows);
  expect(captured(request, 0).url).toBe('https://api.trakt.tv/users/me/watched/shows?extended=noseasons&hidden=true');
  await expect(client.users.watchedShows('me')).rejects.toThrow('Expected watched shows');
  await expect(client.users.watchedMovies('me')).rejects.toThrow('Expected watched movies');
});

it.each(['[{"show":null}]', '[{"show":"bad"}]', '[{"show":{"title":"Incomplete"}}]'])('rejects malformed rows %s', async (body) => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValueOnce(new Response(body));
  await expect(client.users.watchedShows('me')).rejects.toThrow('Expected watched shows');
});

it('retains explicit nulls inside progress', async () => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValueOnce(new Response('{"reset_at":null,"next_episode":null}'));
  const page = await client.shows.progressWatched('5');
  expectTypeOf(page.data.reset_at).toEqualTypeOf<null>();
  expectTypeOf(page.data.next_episode).toExtend<object | null>();
  expect(page.data.next_episode).toBeNull();
});

it('preserves absent reaction keys and empty response data', async () => {
  expect.assertions(2);
  const { client, request } = fixture();
  const noContent = 204;
  request.mockResolvedValueOnce(Response.json({ distribution: { love: 1 } })).mockResolvedValueOnce(new Response(undefined, { status: noContent }));
  const reactions = await client.comments.reactionsSummary('2');
  const removed = await client.comments.reactionsRemove('2', 'love');
  expectTypeOf(reactions.data.distribution.like).toEqualTypeOf<number | undefined>();
  expectTypeOf(removed.data).toEqualTypeOf<undefined>();
  expect(reactions.data.distribution.like).toBeUndefined();
  expect(removed.data).toBeUndefined();
});
