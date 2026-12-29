import type { Equal, ResponseShape, Shape } from '../../scripts/parity-types.ts';
import { expect, expectTypeOf, it } from 'vitest';
import { endpoints, variants } from '../../scripts/native.ts';

const SCHEMA = { method: 'GET', path: '/movies/:id', responses: { 200: {} } };
const OPERATION = { operationId: 'getMoviesSummary', responses: { 200: {} } };
const PATHS = { '/movies/{id}': { get: OPERATION } };

it('detects native methods, statuses and optional variants missing from the snapshot', () => {
  expect.assertions(3);
  expect(() => endpoints(PATHS, { movies: { summary: { ...SCHEMA, method: 'POST' } } })).toThrow('Missing POST');
  expect(() => endpoints(PATHS, { movies: { summary: { ...SCHEMA, responses: { 201: {} } } } })).toThrow('Response status drift');
  const pathParams = { shape: { id: { isOptional: (): boolean => true } } };
  expect(() => endpoints(PATHS, { movies: { summary: { ...SCHEMA, pathParams } } })).toThrow('Missing optional');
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

it('rejects a detached variant and nested fields lost from its response', () => {
  expect.assertions(2);
  const routes = endpoints(PATHS, { movies: { summary: SCHEMA } });
  const short = { ...OPERATION, operationId: 'getMoviesDefault' };
  const linked = { ...PATHS, '/movies': { get: short } };
  expect(variants(linked, routes)).toMatchObject([{ name: 'movies.summary', id: short.operationId, fields: [] }]);
  const detached = { ...PATHS, '/movies': { get: structuredClone(short) } };
  expect(() => variants(detached, routes)).toThrow('Review missing native source');
  // Also check the type-level comparison, including optional fields invisible to assignment.
  expectTypeOf<
    [Equal<Native, Page>, Equal<Native, Missing>, Equal<Native, Required>, Equal<Native, NonNullableTitle>, Equal<Native, Rounded>]
  >().toEqualTypeOf<[true, false, false, false, false]>();
});
