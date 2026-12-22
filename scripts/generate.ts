import assert from 'node:assert/strict';
import { mkdir, mkdtempDisposable, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';
import { generateClient } from '@dvcol/open-api-fetch-client/generate';
import { format } from 'oxfmt';

import { ALIASES } from './operations.ts';
import contract from '../contracts/trakt.json' with { type: 'json' };

const SUCCESS = 200;
const OUTPUT = 'src/generated/api.ts';
const HEADER = '// Generated from contracts/trakt.json by pnpm run generate. Do not edit by hand.';

// Resolve the two wire models by operation ID so moving a path preserves the client surface.
const operations = Object.values(contract.paths);
const history = operations.find((route) => 'get' in route && route.get.operationId === 'getSyncHistoryGet');
const remove = operations.find((route) => 'post' in route && route.post.operationId === 'postSyncHistoryRemove');
assert.ok(history && 'get' in history && remove && 'post' in remove);
const { schema: request } = remove.post.requestBody.content['application/json'];
assert.ok('properties' in request);
const { properties: selection } = request;
const { schema } = history.get.responses[SUCCESS].content['application/json'];
assert.ok('ids' in selection && 'items' in schema && 'id' in schema.items.properties);
const { id: viewing } = schema.items.properties;
if (selection.ids.items.format !== 'int64' || viewing.type !== 'integer') throw new Error('Review changed viewing IDs');

// The wire codec reads numeric source text and writes exact decimal tokens.
viewing.type = 'string';
selection.ids.items.type = 'string';
selection.ids.items.format = 'decimal-id';

/** Render into a temporary directory so verification never overwrites the source being checked. */
async function render(input: string, output: string): Promise<string> {
  await generateClient({ input, output, aliases: ALIASES });
  const source = await readFile(output, 'utf8');
  const { code, errors } = await format(OUTPUT, `${HEADER}\n${source}`, defineOxfmtConfig());
  if (errors.length > 0) throw new AggregateError(errors, 'Invalid generated Trakt client');
  return code;
}

await using directory = await mkdtempDisposable(path.join(tmpdir(), 'trakt-api-'));
const input = path.join(directory.path, 'normalized.json');
const output = path.join(directory.path, 'api.ts');
await writeFile(input, JSON.stringify(contract));
const generated = await render(input, output);
if (process.argv.includes('--check')) {
  const repeated = await render(input, output);
  if (repeated !== generated) throw new Error('Trakt client generation is not deterministic');
  const tracked = await readFile(OUTPUT, 'utf8');
  if (tracked !== generated) throw new Error('Stale src/generated/api.ts. Run pnpm run generate and commit the updated source.');
} else {
  await mkdir(path.dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, generated);
}
