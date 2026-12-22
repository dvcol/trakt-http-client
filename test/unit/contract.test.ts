import { expect, it } from 'vitest';
import { normalize } from '../../scripts/normalize.ts';

it('keeps named fields in nested schemas while stripping OpenAPI prose', () => {
  expect.assertions(1);
  const fields = ['description', 'example', 'examples', 'externalDocs', 'summary'];
  const properties = Object.fromEntries(fields.map((field) => [field, { type: 'string', description: 'prose' }]));
  const schema = { type: 'object', required: fields, properties };
  const expected = Object.fromEntries(fields.map((field) => [field, { type: 'string' }]));
  expect(normalize({ summary: 'prose', items: schema })).toStrictEqual({
    items: { type: 'object', required: fields, properties: expected },
  });
});
