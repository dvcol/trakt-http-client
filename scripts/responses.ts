import type { loadContract } from './normalize.ts';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { JSON_BODY } from './normalize.ts';

type Paths = Awaited<ReturnType<typeof loadContract>>['paths'];
const KEYS = z.array(z.string()).nonempty();
const REACTION = z.object({ name: z.literal('reaction_type'), schema: z.object({ enum: KEYS }) });
const SUMMARY = z.looseObject({ properties: z.looseObject({ distribution: z.looseObject({}) }) });
const MEDIA = z.looseObject({ schema: SUMMARY });
const OK = z.looseObject({ content: z.looseObject({ 'application/json': MEDIA }) });

/** The Zod record key enum disappears from additionalProperties. Recover it from the shared reaction parameter. */
function correctDistribution(paths: Paths): void {
  const parameters = z.array(z.unknown()).parse(paths['/comments/{id}/reactions/{reaction_type}']?.delete?.parameters);
  const reaction = parameters.map((param) => REACTION.safeParse(param)).find((item) => item.success);
  assert.ok(reaction, 'Review reaction types');
  const operation = paths['/comments/{id}/reactions/summary']?.get;
  assert.ok(operation, 'Review reaction summary');
  const response = OK.parse(operation.responses['200']);
  const { properties } = response.content['application/json'].schema;
  assert.deepEqual(properties.distribution, { type: 'object', additionalProperties: { type: 'integer' } }, 'Review reaction distribution');
  properties.distribution = { type: 'object', properties: Object.fromEntries(reaction.data.schema.enum.map((key) => [key, { type: 'integer' }])) };
  operation.responses['200'] = response;
}

/** Only z.null() carries this format. A nullable timestamp is still a string or null. */
function correctNulls(value: unknown): void {
  if (value === null || typeof value !== 'object') return;
  if ('format' in value && value.format === 'null') {
    assert.deepEqual(value, { type: 'string', format: 'null', nullable: true }, 'Review literal null emission');
    // OpenAPI requires a literal null here. An omitted or undefined enum would still allow arbitrary strings.
    // oxlint-disable-next-line unicorn/no-null
    Object.assign(value, { enum: [null], format: undefined });
    return;
  }
  for (const field of Object.values(value)) correctNulls(field);
}

/** The pinned exporter uses {} for z.undefined(). Verify each top-level payload against native parity. */
function correctPayload(response: Record<string, unknown>): Record<string, unknown> {
  const media = JSON_BODY.safeParse(response);
  if (!media.success) return response;
  const { schema } = media.data.content['application/json'];
  if (Object.keys(schema).length === 0) schema['x-undefined'] = true;
  return media.data;
}

function correctResponses(paths: Paths): void {
  correctDistribution(paths);
  for (const methods of Object.values(paths)) {
    for (const { responses } of Object.values(methods)) {
      correctNulls(responses);
      for (const [status, response] of Object.entries(responses)) responses[status] = correctPayload(response);
    }
  }
}

export { correctResponses };
