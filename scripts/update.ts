import { writeFile } from 'node:fs/promises';

import { normalize, parseContract } from './normalize.ts';

const TIMEOUT = 30_000;
const SOURCE = 'https://developer.trakt.tv/openapi.json';
const INDENT = 2;

const response = await fetch(SOURCE, { signal: AbortSignal.timeout(TIMEOUT) });
if (!response.ok) throw new Error(`Contract fetch failed with HTTP ${response.status}`);
const contract = parseContract(await response.json());
await writeFile('contracts/trakt.json', `${JSON.stringify(normalize(contract), undefined, INDENT)}\n`);
