import { expect, it } from 'vitest';
import { correctRoutes } from '../../scripts/corrections.ts';
import { createClient } from '../../src/generated/api.ts';
import { fixture } from './fixture.ts';
import { loadContract, normalize, parseContract } from '../../scripts/normalize.ts';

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

const DOCUMENT = {
  openapi: '3.0.2',
  info: { title: 'Trakt', version: '2' },
  servers: [{ url: 'https://api.invalid' }],
  components: { securitySchemes: {} },
};
const FUTURE = { operationId: 'getFutureEntries', responses: { '200': {} } };

it('imports an unfamiliar operation without updating aliases', () => {
  expect.assertions(1);
  const paths = { '/future': { get: FUTURE } };
  expect(parseContract({ ...DOCUMENT, paths }).paths).toMatchObject(paths);
});

it.each([{ get: FUTURE, put: FUTURE }, { get: { responses: {} } }])('rejects duplicate or missing operation IDs', (methods) => {
  expect.assertions(1);
  expect(() => parseContract({ ...DOCUMENT, paths: { '/future': methods } })).toThrow();
});

/** Compare the public method surface independently of each method's implementation. */
function names(api: Record<string, object>): string[] {
  return Object.entries(api).flatMap(([group, methods]) => Object.keys(methods).map((method) => `${group}.${method}`));
}

it('generates every operation and exposes each data method through the account client', async () => {
  expect.assertions(2);
  const contract = await loadContract();
  correctRoutes(contract.paths);
  const operations = Object.values(contract.paths).flatMap((route) => Object.keys(route));
  const generated = createClient({ baseUrl: 'https://api.invalid' });
  const { client } = fixture();
  expect(names(generated)).toHaveLength(operations.length);
  const data = names(generated).filter((name) => !name.startsWith('oauth.'));
  expect(names({ ...client }).toSorted()).toStrictEqual(
    [...data, 'history.removePlays', 'history.removeTitles', 'users.watchedMovies', 'users.watchedShows'].toSorted(),
  );
});
