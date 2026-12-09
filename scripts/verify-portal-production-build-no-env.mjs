#!/usr/bin/env node
// Offline production compilation without admitting repository dotenv files.
import { mkdtemp, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runPortalProductionBuild } from './portal-production-build.mjs';

const file = fileURLToPath(import.meta.url);
const root = resolve(dirname(file), '..');
const portal = resolve(root, 'apps/portal');
if (process.argv[2] === '--child') {
  const require = createRequire(resolve(portal, 'package.json'));
  const { build, loadConfigFromFile } = await import(pathToFileURL(require.resolve('vite')).href);
  const empty = await mkdtemp(resolve(tmpdir(), 'brightpath-portal-build-no-env-'));
  const previous = process.cwd();
  try {
    // vite.config.ts explicitly calls loadEnv(process.cwd()). Evaluate it only
    // from an empty directory, then disable Vite's implicit dotenv loading too.
    process.chdir(empty);
    const loaded = await loadConfigFromFile(
      { command: 'build', mode: 'production' },
      resolve(portal, 'vite.config.ts'),
      empty
    );
    if (!loaded) throw new Error('Portal production configuration was not loaded');
    await build({
      ...loaded.config,
      root: portal,
      configFile: false,
      envDir: false,
      mode: 'production',
    });
  } finally {
    process.chdir(previous);
    await rmdir(empty);
  }
} else {
  const result = await runPortalProductionBuild({
    commandArgs: ['--max-old-space-size=8192', file, '--child'],
    cwd: root,
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      TMPDIR: process.env.TMPDIR,
      NODE_ENV: 'production',
    },
  });
  console.log(`SEC013_PORTAL_PRODUCTION_BUILD_EXIT=${result.status}`);
  process.exitCode = result.status;
}
