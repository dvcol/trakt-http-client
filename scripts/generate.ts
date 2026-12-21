import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

import { generateClient } from '@dvcol/open-api-fetch-client/generate';

import { ALIASES } from './operations.ts';
import contract from '../contracts/trakt.json' with { type: 'json' };

const SUCCESS = 200;
const OUTPUT = 'src/generated/api.ts';
const INPUT = '.local/normalized.json';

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

await mkdir('src/generated', { recursive: true });
await mkdir('.local', { recursive: true });
await writeFile(INPUT, JSON.stringify(contract));
const options = { input: INPUT, output: OUTPUT, aliases: ALIASES };
await generateClient(options);
if (process.argv.includes('--check')) {
  const first = await readFile(OUTPUT, 'utf8');
  await generateClient(options);
  assert.equal(await readFile(OUTPUT, 'utf8'), first);
}
