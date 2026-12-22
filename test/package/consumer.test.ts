import { copyFile, mkdtempDisposable, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { env } from 'node:process';

import { execa as run } from 'execa';
import { describe, expect, it } from 'vitest';

import manifest from '../../package.json' with { type: 'json' };
import config from '../../tsconfig.json' with { type: 'json' };

const TIMEOUT = 90_000;
const ARCHIVE = path.resolve('trakt-http-client.tgz');

/** Test the published dependency tree before upload. Development builds can use the linked runtime. */
async function install(cwd: string): Promise<void> {
  const versions = manifest.devDependencies;
  const dependencies = { [manifest.name]: `file:${ARCHIVE}`, typescript: versions.typescript, '@types/node': versions['@types/node'] };
  const consumer = { private: true, type: 'module', packageManager: manifest.packageManager, dependencies };
  const runtime = path.resolve('.local/open-api-fetch-client');
  const workspace = {
    autoInstallPeers: false,
    registry: 'https://registry.npmjs.org/',
    overrides: env.REGISTRY_CONSUMER === 'true' ? undefined : { '@dvcol/open-api-fetch-client': `file:${runtime}` },
  };
  await writeFile(path.join(cwd, 'package.json'), JSON.stringify(consumer));
  await writeFile(path.join(cwd, 'pnpm-workspace.yaml'), JSON.stringify(workspace));
  await writeFile(path.join(cwd, 'tsconfig.json'), JSON.stringify({ compilerOptions: config.compilerOptions, include: ['consumer.ts'] }));
  await copyFile('fixtures/consumer.ts', path.join(cwd, 'consumer.ts'));
  await run('pnpm', ['install', '--ignore-scripts'], { cwd });
}

describe('packed Trakt client', () => {
  it('packs the checked-out package name and version', async () => {
    expect.assertions(1);
    const { stdout } = await run('tar', ['-xOf', ARCHIVE, 'package/package.json']);
    const packed: unknown = JSON.parse(stdout);
    expect(packed).toMatchObject({ name: manifest.name, version: manifest.version });
  });

  if (env.RELEASE_REF !== undefined) {
    it('matches the exact stable release tag', () => {
      expect.assertions(2);
      expect(manifest.version).toMatch(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u);
      expect(env.RELEASE_REF).toBe(`refs/tags/v${manifest.version}`);
    });
  }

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
