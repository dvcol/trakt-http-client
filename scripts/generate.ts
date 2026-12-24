import assert from 'node:assert/strict';
import { mkdir, mkdtempDisposable, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';
import { generateClient } from '@dvcol/open-api-fetch-client/generate';
import { format } from 'oxfmt';

import { ALIASES } from './operations.ts';
import { parseContract } from './normalize.ts';

const OUTPUT = 'src/generated/api.ts';
const HEADER = '// Generated from contracts/trakt.json by pnpm run generate. Do not edit by hand.';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Mirror the response decoder for standalone IDs, including nested plays. Media keys such as ids.trakt stay numeric. */
function responseIds(schema: unknown): void {
  if (typeof schema !== 'object' || schema === null) return;
  if (isObject(schema) && isObject(schema.properties)) {
    const { id } = schema.properties;
    if (isObject(id) && (id.type === 'integer' || id.type === 'number')) {
      id.type = 'string';
      id.format = 'decimal-id';
    }
  }
  for (const field of Object.values(schema)) responseIds(field);
}

/** The history adapter accepts exact decimal strings and serializes only the selected IDs as integer tokens. */
function removalIds(body: unknown): void {
  const fields = ['content', 'application/json', 'schema', 'properties', 'ids', 'items'];
  let items = body;
  for (const field of fields) {
    assert.ok(isObject(items), 'Review changed history removal request');
    items = items[field];
  }
  assert.ok(isObject(items) && items.format === 'int64', 'Review changed history removal IDs');
  items.type = 'string';
  items.format = 'decimal-id';
}

const contract = parseContract(JSON.parse(await readFile('contracts/trakt.json', 'utf8')));
const operations = Object.values(contract.paths).flatMap((route) => Object.values(route));
for (const operation of operations) responseIds(operation.responses);
removalIds(operations.find(({ operationId }) => operationId === 'postSyncHistoryRemove')?.requestBody);

/** Render into a temporary directory so verification never overwrites the source being checked. */
async function render(input: string, output: string): Promise<string> {
  await generateClient({ input, output, aliases: ALIASES, naming: 'resource' });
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
