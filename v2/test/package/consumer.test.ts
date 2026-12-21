import { copyFile, mkdtempDisposable, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { execa as run } from 'execa';
import { describe, expect, it } from 'vitest';

import manifest from '../../package.json' with { type: 'json' };
import config from '../../tsconfig.json' with { type: 'json' };

const TIMEOUT = 90_000;
const ARCHIVE = path.resolve('trakt-http-client.tgz');

/** Install outside the source tree. Only the unpublished runtime uses a local override. */
async function install(cwd: string): Promise<void> {
  const versions = manifest.devDependencies;
  const dependencies = { [manifest.name]: `file:${ARCHIVE}`, typescript: versions.typescript, '@types/node': versions['@types/node'] };
  const consumer = { private: true, type: 'module', packageManager: manifest.packageManager, dependencies };
  const runtime = path.resolve('.local/open-api-fetch-client');
  const workspace = {
    autoInstallPeers: false,
    registry: 'https://registry.npmjs.org/',
    overrides: { '@dvcol/open-api-fetch-client': `file:${runtime}` },
  };
  await writeFile(path.join(cwd, 'package.json'), JSON.stringify(consumer));
  await writeFile(path.join(cwd, 'pnpm-workspace.yaml'), JSON.stringify(workspace));
  await writeFile(path.join(cwd, 'tsconfig.json'), JSON.stringify({ compilerOptions: config.compilerOptions, include: ['consumer.ts'] }));
  await copyFile('test/package/consumer.ts.txt', path.join(cwd, 'consumer.ts'));
  await run('pnpm', ['install', '--ignore-scripts'], { cwd });
}

describe('packed Trakt client', () => {
  it(
    'resolves public declarations and runs natively without the generator or a cache',
    async () => {
      expect.assertions(1);
      await using sandbox = await mkdtempDisposable(path.join(tmpdir(), 'trakt-consumer-'));
      const cwd = sandbox.path;
      await install(cwd);
      await run('pnpm', ['exec', 'tsc', '--noEmit'], { cwd });
      const result = await run(process.execPath, ['consumer.ts'], { cwd });
      expect(result.exitCode).toBe(0);
    },
    TIMEOUT,
  );
});
