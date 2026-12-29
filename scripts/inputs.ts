import type { loadContract } from './normalize.ts';
import assert from 'node:assert/strict';
import { z } from 'zod';
import extended from './extended.json' with { type: 'json' };

type Operation = Awaited<ReturnType<typeof loadContract>>['paths'][string][string];

const MEDIA = z.looseObject({ schema: z.looseObject({}) });
const BODY = z.looseObject({ content: z.looseObject({ 'application/json': MEDIA }) });
const PARAMETER = z.looseObject({ in: z.string(), name: z.string(), schema: z.looseObject({}) });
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
function correctQuery(operation: Operation): void {
  const fields = EXTENDED.get(operation.operationId);
  if (fields === undefined) return;
  const parameters = PARAMETER.array().parse(operation.parameters);
  const value = parameters.find((parameter) => parameter.in === 'query' && parameter.name === 'extended');
  assert.ok(value, `Review missing extended for ${operation.operationId}`);
  assert.deepEqual(value.schema, { nullable: true }, `Review extended for ${operation.operationId}`);
  value.schema = { type: 'string', nullable: true, enum: extendedValues(operation.operationId, fields) };
  correctLinks(parameters, operation.operationId);
  operation.parameters = parameters;
}

/** The exporter never sets requestBody.required, even for an object or a union that rejects undefined. */
function correctInput(operation: Operation): void {
  correctQuery(operation);
  if (operation.requestBody === undefined) return;
  const body = BODY.parse(operation.requestBody);
  assert.equal(body.required, undefined, `Review request body for ${operation.operationId}`);
  const empty = Object.keys(body.content['application/json'].schema).length === 0;
  assert.equal(empty, EMPTY.has(operation.operationId), `Review empty body for ${operation.operationId}`);
  if (!empty && !OPTIONAL.has(operation.operationId)) operation.requestBody = { ...body, required: true };
}

/** Preserve the argument position for request options when z.undefined() became an empty JSON schema. */
function emptyBodies(source: string): string {
  const placeholder = /Body\?: unknown\b/gu;
  assert.equal([...source.matchAll(placeholder)].length, EMPTY.size, 'Review empty body emission');
  return source.replaceAll(placeholder, 'Body?: undefined');
}

export { correctInput, emptyBodies };
