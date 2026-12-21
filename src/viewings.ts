import type { ApiHistoryList200Item } from './generated/api.ts';

import { isDeepStrictEqual } from 'node:util';

const DECIMAL_ID = /^[1-9][0-9]{0,18}$/u;
const MAX_ID = 9_223_372_036_854_775_807n;

interface SourceContext {
  source?: string;
}

/** Each viewing has its own positive signed int64. Never accept a rounded JS number as input. */
function viewingId(value: unknown): string {
  if (typeof value === 'string' && DECIMAL_ID.test(value) && BigInt(value) <= MAX_ID) return value;
  throw new TypeError('Expected an exact decimal history ID');
}

/** Read the original numeric lexeme while the reviver still has access to it. */
function revive(this: unknown, ...[key, value, context]: [string, unknown, SourceContext?]): unknown {
  if (key !== 'id' || typeof this !== 'object' || this === null || !('watched_at' in this)) return value;
  return viewingId(typeof value === 'number' ? context?.source : value);
}

/** Preserve IDs before generated types are applied, including a revoke response with no body. */
async function decode(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return undefined;
  const parsed: unknown = JSON.parse(text, revive);
  return parsed;
}

/** Match a single recorded play. A title can have several distinct history entries. */
function uniquePlays(items: readonly ApiHistoryList200Item[]): ApiHistoryList200Item[] {
  const entries = new Map<string, ApiHistoryList200Item>();
  for (const item of items) {
    const id = viewingId(item.id);
    const previous = entries.get(id);
    if (previous && !isDeepStrictEqual(previous, item)) throw new TypeError('Conflicting history entries');
    entries.set(id, item);
  }
  return [...entries.values()];
}

/** Validate every decimal before emitting the API's unquoted integer tokens. */
function removalBody(ids: readonly string[]): string {
  const values = new Set(ids.map((id) => viewingId(id)));
  if (values.size === 0 || values.size !== ids.length) throw new TypeError('Choose distinct history IDs');
  return `{"ids":[${[...values].join(',')}]}`;
}

export { decode, removalBody, uniquePlays };
