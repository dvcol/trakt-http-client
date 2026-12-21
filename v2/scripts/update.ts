import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { ALIASES } from './operations.ts';

const TIMEOUT = 30_000;
const SOURCE = 'https://developer.trakt.tv/openapi.json';
const INDENT = 2;
const METHODS = z.record(z.string(), z.unknown());
const SERVER = z.object({ url: z.url() });
const DOCUMENT = z.object({
  openapi: z.literal('3.0.2'),
  paths: z.record(z.string(), METHODS),
  servers: z.array(SERVER),
  components: z.object({ securitySchemes: METHODS }),
});
const RESPONSES = z.record(z.string(), z.looseObject({}));
const OPERATION = z.looseObject({ operationId: z.string(), responses: RESPONSES });
const PROSE = new Set(['description', 'example', 'examples', 'externalDocs', 'summary']);

/** Stable key order keeps the diff focused on changes to the selected wire shapes. */
function normalize(key: string, value: unknown): unknown {
  if (PROSE.has(key) && key !== 'description') return undefined;
  if (key === 'description') return value === 'Response' ? value : undefined;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const entries = Object.entries(value);
  return Object.fromEntries(entries.toSorted(([left], [right]) => left.localeCompare(right, 'en')));
}

const response = await fetch(SOURCE, { signal: AbortSignal.timeout(TIMEOUT) });
if (!response.ok) throw new Error(`Contract fetch failed with HTTP ${response.status}`);
const { openapi, paths, servers, components } = DOCUMENT.parse(await response.json());
const selected: Record<string, Record<string, unknown>> = {};
const found = new Set<string>();
for (const [route, methods] of Object.entries(paths)) {
  for (const [method, raw] of Object.entries(methods)) {
    const operation = OPERATION.safeParse(raw);
    if (operation.success && Object.hasOwn(ALIASES, operation.data.operationId)) {
      const { operationId, responses } = operation.data;
      assert.ok(!found.has(operationId), `Duplicate operation ${operationId}`);
      found.add(operationId);
      for (const item of Object.values(responses)) item.description = 'Response';
      selected[route] = { ...selected[route], [method]: operation.data };
    }
  }
}
assert.deepEqual(found, new Set(Object.keys(ALIASES)));
const info = { title: 'Trakt client subset', version: '2.0.0' };
await writeFile('contracts/trakt.json', `${JSON.stringify({ openapi, info, servers, components, paths: selected }, normalize, INDENT)}\n`);
