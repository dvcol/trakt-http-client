import type { loadContract } from './normalize.ts';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { PARAMETER } from './normalize.ts';

const METHOD = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const KEY = z.string().regex(/^[\w]+$/u);
const FIELDS = z.record(KEY, z.unknown());
const OPTIONAL = z.custom<() => boolean>((value) => typeof value === 'function');
const PARAM = z.object({ isOptional: OPTIONAL });
const ROUTE = z.object({
  method: METHOD,
  path: z.string(),
  responses: z.record(z.string().regex(/^\d{3}$/u), z.unknown()),
  query: z.unknown().optional(),
  body: z.unknown().optional(),
  pathParams: z.object({ shape: z.record(KEY, PARAM) }).optional(),
});
type Paths = Awaited<ReturnType<typeof loadContract>>['paths'];
type Route = z.infer<typeof ROUTE>;
interface Endpoint {
  name: string;
  route: Route;
  id: string;
  tags: string[];
  fields: string[];
}
const TAGS = z.array(z.string());
const SEGMENT = /:(?<field>\w+)/gu;

/** Keep both native definitions even when the exporter overwrites the first one. */
function flatten(tree: unknown, prefix = ''): { name: string; route: Route }[] {
  return Object.entries(FIELDS.parse(tree)).flatMap(([key, value]) => {
    const name = prefix + key;
    if (value !== null && typeof value === 'object' && 'method' in value) return [{ name, route: ROUTE.parse(value) }];
    return flatten(value, `${name}.`);
  });
}

/** A nullable segment can express the short path directly. Other optional fields still need their own route. */
function omits(parameters: unknown, field: string): boolean {
  const values = PARAMETER.array().parse(parameters ?? []);
  return values.some(
    (value) => value.in === 'path' && value.name === field && value.schema['x-omit-if-null'] === true && value.schema.nullable === true,
  );
}

function endpoint(paths: Paths, name: string, route: Route): Endpoint {
  const path = route.path.replaceAll(SEGMENT, '{$<field>}');
  const operation = paths[path]?.[route.method.toLowerCase()];
  assert.ok(operation, `Missing ${route.method} ${path} for ${name}`);
  assert.deepEqual(Object.keys(operation.responses), Object.keys(route.responses), `Response status drift in ${name}`);
  const fields = [...route.path.matchAll(SEGMENT)].map((match) => KEY.parse(match.groups?.field));
  for (const field of fields) {
    if (route.pathParams?.shape[field]?.isOptional() === true && !omits(operation.parameters, field)) {
      const shorter = path.replace(`/{${field}}`, '');
      assert.ok(paths[shorter]?.[route.method.toLowerCase()], `Missing optional ${route.method} ${shorter} for ${name}`);
    }
  }
  return { name, route, fields, id: operation.operationId, tags: TAGS.parse(operation.tags) };
}

function endpoints(paths: Paths, tree: unknown): Endpoint[] {
  const entries = flatten(tree).map(({ name, route }) => endpoint(paths, name, route));
  assert.ok(entries.length > 0, 'No native definitions');
  return entries;
}

/** Follow the original operation ID even if the contract has been cloned or serialized. */
function variants(paths: Paths, entries: Endpoint[]): Endpoint[] {
  const original = new Map(entries.map((entry) => [entry.id, entry]));
  const methods = Object.entries(paths).flatMap(([path, group]) => Object.values(group).map((operation) => ({ path, operation })));
  return methods
    .filter(({ operation }) => !original.has(operation.operationId))
    .map(({ path, operation }) => {
      const id = operation.operationId;
      const source = operation['x-source-operation-id'];
      const entry = typeof source === 'string' ? original.get(source) : undefined;
      assert.ok(entry, `Review missing native source for ${id}`);
      assert.deepEqual(Object.keys(operation.responses), Object.keys(entry.route.responses), `Response status drift in ${id}`);
      const fields = entry.fields.filter((field) => path.includes(`{${field}}`));
      return { name: entry.name, route: entry.route, id, fields, tags: TAGS.parse(operation.tags) };
    });
}
export { endpoints, variants };
export type { Endpoint };
