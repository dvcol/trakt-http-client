import type { Equal, ResponseShape, Shape } from '../../scripts/parity-types.ts';
import { expect, expectTypeOf, it } from 'vitest';
import { endpoints, variants } from '../../scripts/native.ts';
import { signatures } from '../../scripts/signatures.ts';

const SCHEMA = { method: 'GET', path: '/movies/:id', responses: { 200: {} } };
const OPERATION = { tags: ['movies'], operationId: 'getMoviesSummary', responses: { 200: {} } };
const PATHS = { '/movies/{id}': { get: OPERATION } };

it('detects native methods, statuses and optional variants missing from the snapshot', () => {
  expect.assertions(3);
  expect(() => endpoints(PATHS, { movies: { summary: { ...SCHEMA, method: 'POST' } } })).toThrow('Missing POST');
  expect(() => endpoints(PATHS, { movies: { summary: { ...SCHEMA, responses: { 201: {} } } } })).toThrow('Response status drift');
  const pathParams = { shape: { id: { isOptional: (): boolean => true } } };
  expect(() => endpoints(PATHS, { movies: { summary: { ...SCHEMA, pathParams } } })).toThrow('Missing optional');
});

it('requires explicit segment omission before accepting a nullable path without a shorter method', () => {
  expect.assertions(2);
  const pathParams = { shape: { id: { isOptional: (): boolean => true } } };
  const native = { movies: { summary: { ...SCHEMA, pathParams } } };
  const schema = { type: 'string', nullable: true };
  const parameter = { in: 'path', name: 'id', schema };
  const missing = { '/movies/{id}': { get: { ...OPERATION, parameters: [parameter] } } };
  expect(() => endpoints(missing, native)).toThrow('Missing optional');
  const marked = { ...parameter, schema: { ...schema, 'x-omit-if-null': true } };
  const covered = { '/movies/{id}': { get: { ...OPERATION, parameters: [marked] } } };
  expect(endpoints(covered, native)).toMatchObject([{ id: OPERATION.operationId }]);
});

it('retains the two different methods when native definitions share a path and verb', () => {
  expect.assertions(1);
  const result = endpoints(PATHS, { movies: { summary: SCHEMA, minimal: { summary: SCHEMA } } });
  expect(result.map(({ name }) => name)).toStrictEqual(['movies.summary', 'movies.minimal.summary']);
});

type Native = ResponseShape<{ _output: { rows: { id: number; ids: { trakt: number }; title?: string | null }[] } }>;
type Page = Shape<{ rows: { id: string; ids: { trakt: number }; title?: string | null }[] }>;
interface Missing {
  rows: { id: string; ids: { trakt: number } }[];
}
interface Required {
  rows: { id: string; ids: { trakt: number }; title: string | null }[];
}
interface NonNullableTitle {
  rows: { id: string; ids: { trakt: number }; title?: string }[];
}
interface Rounded {
  rows: { id: number; ids: { trakt: number }; title?: string | null }[];
}

const SHORT = { ...OPERATION, operationId: 'getMoviesDefault' };

it('checks variant sources and statuses after copying a prepared contract', () => {
  expect.assertions(3);
  const routes = endpoints(PATHS, { movies: { summary: SCHEMA } });
  const copy = { ...structuredClone(SHORT), 'x-source-operation-id': OPERATION.operationId };
  const linked = { ...PATHS, '/movies': { get: copy } };
  expect(variants(linked, routes)).toMatchObject([{ name: 'movies.summary', id: SHORT.operationId, fields: [] }]);
  const missing = { ...PATHS, '/movies': { get: SHORT } };
  expect(() => variants(missing, routes)).toThrow('Review missing native source');
  const drift = { ...PATHS, '/movies': { get: { ...copy, responses: { 201: {} } } } };
  expect(() => variants(drift, routes)).toThrow('Response status drift');
  // Compare nested fields as well, including optional properties invisible to assignment.
  expectTypeOf<
    [Equal<Native, Page>, Equal<Native, Missing>, Equal<Native, Required>, Equal<Native, NonNullableTitle>, Equal<Native, Rounded>]
  >().toEqualTypeOf<[true, false, false, false, false]>();
});

it('uses the first contract tag and preserves unrelated operation names during parity checks', () => {
  expect.assertions(1);
  const paths = { '/movies/{id}': { get: { ...OPERATION, operationId: 'getPopular' } } };
  const routes = endpoints(paths, { catalog: { popular: SCHEMA } });
  expect(routes.flatMap((entry) => signatures(entry))).toContain("type apiMoviesGetPopularMethod = Api['movies']['getPopular'];");
});
