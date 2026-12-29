import assert from 'node:assert/strict';
import { mkdir, mkdtempDisposable, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';
import { generateClient } from '@dvcol/open-api-fetch-client/generate';
import { format } from 'oxfmt';

import { correctRoutes, emptyBodies, emptyResponses, nativeUrls } from './corrections.ts';
import { ALIASES } from './operations.ts';
import { loadContract } from './normalize.ts';

const OUTPUT = 'src/generated/api.ts';
const HEADER = '// Generated from contracts/trakt.json by pnpm run generate. Do not edit by hand.';

/** Narrow schema objects without treating OpenAPI arrays as dictionaries. */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Use the original decimal digits for both ends of a read followed by a write. */
function decimalId(schema: unknown): void {
  if (isObject(schema) && (schema.type === 'integer' || schema.type === 'number')) {
    schema.type = 'string';
    schema.format = 'decimal-id';
  }
}

/** Mirror the response decoder for standalone IDs, including nested plays. Media keys such as ids.trakt stay numeric. */
function responseIds(schema: unknown): void {
  if (typeof schema !== 'object' || schema === null) return;
  if (isObject(schema) && isObject(schema.properties)) decimalId(schema.properties.id);
  for (const field of Object.values(schema)) responseIds(field);
}

/** Only item ranks use standalone IDs. Reordering the lists themselves uses numeric media keys. */
const REQUEST_IDS = new Map([
  ['postSyncHistoryRemove', ['ids', 'items']],
  ['postNotesCreate', ['attached_to', 'properties', 'id']],
  ['postSyncFavoritesReorder', ['rank', 'items']],
  ['postSyncWatchlistReorder', ['rank', 'items']],
  ['postUsersListsListReorder', ['rank', 'items']],
  ['postUsersListsListReorderItems', ['rank', 'items']],
]);

/** Require review if an endpoint using unquoted ID tokens changes its payload shape. */
function requestId(body: unknown, fields: string[], operationId: string): void {
  let schema = body;
  const message = `Review changed IDs in ${operationId}`;
  for (const field of ['content', 'application/json', 'schema', 'properties', ...fields]) {
    assert.ok(isObject(schema), message);
    schema = schema[field];
  }
  assert.ok(isObject(schema) && (schema.type === 'number' || schema.type === 'integer'), message);
  if (operationId === 'postSyncHistoryRemove') assert.equal(schema.format, 'int64', message);
  decimalId(schema);
}

const contract = await loadContract();
correctRoutes(contract.paths);
const operations = Object.values(contract.paths).flatMap((route) => Object.values(route));
for (const { responses, parameters } of operations) {
  responseIds(responses);
  for (const parameter of Array.isArray(parameters) ? parameters : []) {
    if (isObject(parameter) && parameter.in === 'path' && parameter.name === 'id') decimalId(parameter.schema);
  }
}
for (const [operationId, fields] of REQUEST_IDS) {
  const operation = operations.find((candidate) => candidate.operationId === operationId);
  requestId(operation?.requestBody, fields, operationId);
}

/** Render into a temporary directory so verification never overwrites the source being checked. */
async function render(input: string, output: string): Promise<string> {
  await generateClient({ input, output, aliases: ALIASES, naming: 'resource' });
  const source = await readFile(output, 'utf8');
  const corrected = nativeUrls(emptyResponses(emptyBodies(source)));
  const { code, errors } = await format(OUTPUT, `${HEADER}\n${corrected}`, defineOxfmtConfig());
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
