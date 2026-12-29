import type { Endpoint } from './native.ts';
import { camel } from 'orval';
import { ALIASES } from './operations.ts';

const FULL = new Map([
  ['users.watched.movies', 'watchedMovies'],
  ['users.watched.shows', 'watchedShows'],
]);
const HISTORY = new Map(Object.entries(ALIASES));

/** Match the SDK names, including the public history aliases. Missing or renamed exports fail compilation. */
function names(entry: Endpoint): { symbol: string; method: string } {
  const full = FULL.get(entry.name);
  if (full !== undefined) return { symbol: camel(`api-users-${full}`), method: `Trakt['users']['${full}']` };
  const alias = HISTORY.get(entry.id);
  const suffix = entry.id.replace(/^[a-z]+/u, '');
  const resource = alias?.resource ?? camel(entry.name.split('.')[0] ?? '');
  const local = alias?.method ?? camel(camel(suffix).slice(resource.length));
  return { symbol: camel(`api-${resource}-${local}`), method: `Api['${resource}']['${local}']` };
}

function assertion(label: string, expected: string, actual: string): string {
  return `type ${label} = Check<Equal<Shape<${expected}>, Shape<${actual}>>>;`;
}

/** Narrow omissions separately. A type omitted by ts-rest maps to a separate URL in the generated SDK. */
function pathField(entry: Endpoint, field: string): string {
  if (!entry.route.pathParams?.shape[field]) return 'string';
  const value = `Exclude<Result<${names(entry).symbol}Route['pathParams']>['${field}'],undefined>`;
  if (field === 'id' && entry.name !== 'episodes.watchnow') return `Decimal<${value}>`;
  if (field === 'type' && entry.name.startsWith('search.')) return `Search<${value}>`;
  return value;
}

function request(entry: Endpoint): string[] {
  const { symbol } = names(entry);
  const args = entry.fields.map((field) => pathField(entry, field));
  if (entry.route.body !== undefined) args.push(`Body<'${entry.id}',Result<${symbol}Route['body']>>`);
  if (entry.route.query !== undefined) args.push(`Params<Query<'${entry.id}',Result<${symbol}Route['query']>>>`);
  args.push('RequestInit|undefined');
  const arity = assertion(`${symbol}Arity`, `Tuple<[${args.join(',')}]>['length']`, `Parameters<${symbol}Method>['length']`);
  return [arity, ...args.map((expected, index) => assertion(`${symbol}Argument${index}`, expected, `Parameters<${symbol}Method>[${index}]`))];
}

function response(entry: Endpoint, status: string): string {
  const { symbol } = names(entry);
  const expected = `ResponseShape<${symbol}Route['responses'][${status}]>`;
  const actual = status.startsWith('2')
    ? `Extract<Awaited<ReturnType<${symbol}Method>>,{status:${status}}>['data']`
    : `Extract<SDK.${symbol}Response${status},{status:${status}}>['data']`;
  if (entry.name === 'certifications.list') return `type ${symbol}Status${status}=Check<Each<${expected},Shape<${actual}>>>;`;
  return assertion(`${symbol}Status${status}`, expected, actual);
}

function statusChecks(entry: Endpoint): string[] {
  const { symbol } = names(entry);
  const codes = Object.keys(entry.route.responses);
  const success = codes.filter((status) => status.startsWith('2'));
  const failures = codes.filter((status) => !status.startsWith('2'));
  const checks = [assertion(`${symbol}Success`, success.join('|'), `Awaited<ReturnType<${symbol}Method>>['status']`)];
  if (failures.length > 0) checks.push(assertion(`${symbol}Failures`, failures.join('|'), `SDK.${symbol}ResponseError['status']`));
  return [...checks, ...codes.map((status) => response(entry, status))];
}

function signatures(entry: Endpoint): string[] {
  const { symbol, method } = names(entry);
  const native = entry.name
    .split('.')
    .map((field) => `['${field}']`)
    .join('');
  return [`type ${symbol}Route = Contract${native};`, `type ${symbol}Method = ${method};`, ...request(entry), ...statusChecks(entry)];
}
export { signatures };
