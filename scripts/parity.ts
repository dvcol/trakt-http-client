import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execa } from 'execa';
import { z } from 'zod';
import { correctRoutes } from './corrections.ts';
import { loadContract, normalize, parseContract } from './normalize.ts';
import { endpoints, variants } from './native.ts';
import { signatures } from './signatures.ts';

const ROOT = '.local/trakt-api';
const CONTRACT = 'projects/api/src/contracts/traktContract.ts';
const FILE = '.local/parity.ts';
const HEADER = `import type {traktContract} from './trakt-api/${CONTRACT}';
import type * as SDK from '../src/generated/api.ts';
import type {Trakt} from '../src/index.ts';
import type {Tuple,Each,Search,Decimal,Body,Check,Equal,Params,Query,ResponseShape,Result,Shape} from '../scripts/parity-types.ts';
type Contract=typeof traktContract;
type Api=ReturnType<typeof SDK.createClient>;`;

/** Check the pinned version before executing any reference code. */
async function reference(): Promise<unknown> {
  const revision = await readFile('contracts/native-revision', 'utf8');
  const head = await execa('git', ['rev-parse', 'HEAD'], { cwd: ROOT });
  assert.equal(head.stdout, revision.trim(), 'Native checkout does not match contracts/native-revision');
  await execa('bun', ['trakt-api/projects/openapi/generate.ts'], { cwd: '.local' });
  const native: unknown = await import(path.resolve(ROOT, CONTRACT));
  return z.object({ traktContract: z.unknown() }).parse(native).traktContract;
}

const tree = await reference();
const contract = await loadContract();
const document = await readFile('.local/openapi.json', 'utf8');
const upstream = parseContract(JSON.parse(document));
assert.deepEqual(normalize(upstream), contract, 'Native export differs from contracts/trakt.json');
const exported = new Set(Object.values(contract.paths).flatMap((methods) => Object.values(methods).map((operation) => operation.operationId)));
correctRoutes(contract.paths);
const entries = endpoints(contract.paths, tree);
assert.deepEqual(new Set(entries.map(({ id }) => id)), exported, 'Route coverage differs');
const watchedCollisions = 2;
assert.equal(entries.length, exported.size + watchedCollisions, 'Review duplicate native paths');
const derived = variants(contract.paths, entries);
const lines = [...entries, ...derived].flatMap((entry) => signatures(entry));
await writeFile(FILE, [HEADER, ...lines].join('\n'));
await execa(
  'pnpm',
  [
    'exec',
    'tsc',
    '--ignoreConfig',
    '--noEmit',
    '--pretty',
    '--skipLibCheck',
    '--allowImportingTsExtensions',
    '--module',
    'preserve',
    '--target',
    'esnext',
    '--strict',
    '--types',
    'node',
    FILE,
  ],
  { stdout: 'inherit' },
);
const statuses = entries.reduce((sum, entry) => sum + Object.keys(entry.route.responses).length, 0);
process.stdout.write(`Verified ${entries.length} native definitions and ${statuses} response statuses plus ${derived.length} derived operations.\n`);
