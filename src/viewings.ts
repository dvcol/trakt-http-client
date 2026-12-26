import type { ApiHistoryList200Item } from './generated/api.ts';

import { isDeepStrictEqual } from 'node:util';

import { decimalId } from './identifiers.ts';

/** Match a single recorded play. A title can have several distinct history entries. */
function uniquePlays(items: readonly ApiHistoryList200Item[]): ApiHistoryList200Item[] {
  const entries = new Map<string, ApiHistoryList200Item>();
  for (const item of items) {
    const id = decimalId(item.id);
    const previous = entries.get(id);
    if (previous && !isDeepStrictEqual(previous, item)) throw new TypeError('Conflicting history entries');
    entries.set(id, item);
  }
  return [...entries.values()];
}

export { uniquePlays };
