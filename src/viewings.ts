import type { ApiHistoryList200Item } from './generated/api.ts';

import { z } from 'zod';
import { decimalId } from './identifiers.ts';

// The extension selects one media kind at a time. Never strip a nested filter and widen a deletion to a whole show.
const MEDIA_IDS = z.strictObject({ trakt: z.int().positive() });
const TITLES = z
  .array(z.strictObject({ ids: MEDIA_IDS }))
  .min(1)
  .refine((titles) => new Set(titles.map(({ ids }) => ids.trakt)).size === titles.length, 'Choose distinct titles');
const TITLE_SELECTION = z.union([
  z.strictObject({ movies: TITLES }),
  z.strictObject({ shows: TITLES }),
  z.strictObject({ seasons: TITLES }),
  z.strictObject({ episodes: TITLES }),
]);

type TitleKind = 'movies' | 'shows' | 'seasons' | 'episodes';

/** Also reject mixed groups passed through variables, where excess property checks no longer apply. */
type HistoryTitles = {
  [Kind in TitleKind]: Record<Kind, z.input<typeof TITLES>> & Partial<Record<Exclude<TitleKind, Kind> | 'ids', never>>;
}[TitleKind];

/** JSON objects have unordered keys. Arrays preserve position and must not compare equal to objects. */
function sameJson(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const entries = Object.entries(left);
  if (entries.length !== Object.keys(right).length) return false;
  return entries.every(([key, value]) => Object.hasOwn(right, key) && sameJson(value, Reflect.get(right, key)));
}

/** Match a single recorded play. A title can have several distinct history entries. */
function uniquePlays(items: readonly ApiHistoryList200Item[]): ApiHistoryList200Item[] {
  const entries = new Map<string, ApiHistoryList200Item>();
  for (const item of items) {
    const id = decimalId(item.id);
    const previous = entries.get(id);
    if (previous && !sameJson(previous, item)) throw new TypeError('Conflicting history entries');
    entries.set(id, item);
  }
  return [...entries.values()];
}

export { uniquePlays, TITLE_SELECTION };
export type { HistoryTitles };
