import type { Fixture } from './fixture.ts';
import { expect, it } from 'vitest';
import { captured, fixture } from './fixture.ts';

const FIRST = '9007199254740992';
const SECOND = '9007199254740993';
const ENTRIES = `[{"id":${FIRST}},{"id":${SECOND}}]`;

it('attaches a private note to the chosen rewatch without rounding its ID', async () => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValueOnce(new Response(ENTRIES)).mockResolvedValueOnce(Response.json({}));
  const { data } = await client.history.list({ type: 'movies', id: '17' });
  const entry = data.at(1);
  expect.assert(entry);
  const notes = 'A "second" viewing';
  await client.notes.create({ notes, privacy: 'private', attached_to: { type: 'history', id: entry.id } });
  expect(captured(request, 1).body).toBe(`{"notes":${JSON.stringify(notes)},"privacy":"private","attached_to":{"type":"history","id":${SECOND}}}`);
});

/** Each endpoint accepts IDs from item responses, including the two personal list routes. */
async function reorder(client: Fixture['client'], group: string, rank: string[]): Promise<unknown> {
  if (group === 'watchlist') return client.sync.watchlistReorder({ rank });
  if (group === 'favorites') return client.sync.favoritesReorder({ rank });
  if (group === 'items') return client.users.listsListReorderItems('me', 'films', { rank });
  return client.users.listsListReorder('me', 'films', { rank });
}

it.each(['watchlist', 'favorites', 'items', 'list'])('keeps adjacent item IDs distinct for %s reordering', async (group) => {
  expect.assertions(1);
  const { client, request } = fixture();
  request.mockResolvedValueOnce(new Response(ENTRIES)).mockResolvedValueOnce(Response.json({}));
  const { data } = await client.users.watchlistMovies('me', 'rank');
  const rank = data.map((item) => item.id).toReversed();
  await reorder(client, group, rank);
  expect(captured(request, 1).body).toBe(`{"rank":[${SECOND},${FIRST}]}`);
});

it('retains numeric list keys and optional note targets', async () => {
  expect.assertions(2);
  const lists = fixture();
  lists.request.mockResolvedValueOnce(Response.json({}));
  await lists.client.users.listsReorder('me', { rank: [17, 18] });
  expect(captured(lists.request, 0).body).toBe('{"rank":[17,18]}');
  const note = fixture();
  note.request.mockResolvedValueOnce(Response.json({}));
  await note.client.notes.create({ notes: 'Review', attached_to: { type: 'rating' } });
  expect(captured(note.request, 0).body).toBe('{"notes":"Review","attached_to":{"type":"rating"}}');
});

it('rejects invalid ID tokens in note targets and item ranks before sending anything', async () => {
  expect.assertions(4);
  const { client, request } = fixture();
  await expect(client.notes.create({ notes: 'Review', attached_to: { type: 'history' } })).rejects.toThrow(TypeError);
  const attachedTo = { type: 'history', id: '1.5' } as const;
  await expect(client.notes.create({ notes: 'Review', attached_to: attachedTo })).rejects.toThrow(TypeError);
  await expect(client.sync.watchlistReorder({ rank: ['1,2'] })).rejects.toThrow(TypeError);
  expect(request).not.toHaveBeenCalled();
});
