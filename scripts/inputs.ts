import type { loadContract } from './normalize.ts';
import assert from 'node:assert/strict';
import type { z } from 'zod';
import { JSON_BODY, PARAMETER } from './normalize.ts';
import extended from './extended.json' with { type: 'json' };

type Operation = Awaited<ReturnType<typeof loadContract>>['paths'][string][string];

const OPTIONAL = new Set(['postYounifyRefresh', 'postYounifyRefreshAll']);
const EMPTY = new Set([
  'postUsersFollow',
  'postUsersBlock',
  'postUsersListsListLike',
  'postUsersRequestsApprove',
  'postRecommendationsPeopleHide',
  'postMoviesJustwatchRefresh',
  'postShowsJustwatchRefresh',
  'postPeopleFollow',
  'postListsLike',
  'postCommentsLike',
  'postCommentsReactionsAdd',
]);
const EXTENDED = new Map(Object.entries(extended).flatMap(([fields, operations]) => operations.map((id) => [id, fields] as const)));

/** Native CombinationsFrom selects nonempty subsequences in declaration order. */
function selections(fields: string[]): string[] {
  const [first, ...rest] = fields;
  if (first === undefined) return [];
  const suffixes = selections(rest);
  return [first, ...suffixes, ...suffixes.map((suffix) => `${first},${suffix}`)];
}

/** Treat full,images as one native search flag. Add legacy single choices only after expansion. */
function extendedValues(id: string, fields: string): string[] {
  const values = selections(fields.split(' '));
  if (id.startsWith('getSearch')) return [...values, 'full', 'images'];
  if (id.endsWith('People')) return [...values, 'full'];
  return values;
}

function correctLinks(parameters: z.infer<typeof PARAMETER>[], id: string): void {
  const links = parameters.find((parameter) => parameter.in === 'query' && parameter.name === 'links');
  if (links) {
    assert.deepEqual(links.schema, { nullable: true }, `Review links for ${id}`);
    links.schema = { type: 'string', nullable: true, enum: selections(['tvos', 'direct', 'android', 'webos']) };
  }
}

/** The Zod custom schema stores its literal type only in the native TypeScript declarations. */
function correctQuery(operation: Operation, parameters: z.infer<typeof PARAMETER>[]): void {
  const fields = EXTENDED.get(operation.operationId);
  if (fields === undefined) return;
  const value = parameters.find((parameter) => parameter.in === 'query' && parameter.name === 'extended');
  assert.ok(value, `Review missing extended for ${operation.operationId}`);
  assert.deepEqual(value.schema, { nullable: true }, `Review extended for ${operation.operationId}`);
  value.schema = { type: 'string', nullable: true, enum: extendedValues(operation.operationId, fields) };
  correctLinks(parameters, operation.operationId);
}

/** Only nullable path arguments represent an omitted segment in the native client. */
function correctParameters(operation: Operation): void {
  if (operation.parameters === undefined) return;
  const parameters = PARAMETER.array().parse(operation.parameters);
  correctQuery(operation, parameters);
  for (const parameter of parameters) {
    if (parameter.in === 'path' && parameter.schema.nullable === true) parameter.schema['x-omit-if-null'] = true;
  }
  operation.parameters = parameters;
}

/** The exporter never sets requestBody.required, even for an object or a union that rejects undefined. */
function correctInput(operation: Operation): void {
  correctParameters(operation);
  if (operation.requestBody === undefined) return;
  const body = JSON_BODY.parse(operation.requestBody);
  assert.equal(body.required, undefined, `Review request body for ${operation.operationId}`);
  const empty = Object.keys(body.content['application/json'].schema).length === 0;
  assert.equal(empty, EMPTY.has(operation.operationId), `Review empty body for ${operation.operationId}`);
  if (empty) body.content['application/json'].schema['x-undefined'] = true;
  else if (!OPTIONAL.has(operation.operationId)) body.required = true;
  operation.requestBody = body;
}

export { correctInput };
