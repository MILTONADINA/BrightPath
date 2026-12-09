#!/usr/bin/env node
/** Production build with the canonical config, without opening any repository dotenv file. */
import { createRequire } from 'node:module';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { runPortalProductionBuild } from './portal-production-build.mjs';

const script = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(script), '..');
const portal = path.join(root, 'apps/portal');
if (process.argv.includes('--child')) {
  // vite.config.ts itself calls loadEnv(process.cwd()). Its cwd is an empty,
  // owned directory; Vite's second, implicit load is explicitly disabled too.
  assert.deepEqual(readdirSync(process.cwd()), []);
  const req = createRequire(path.join(portal, 'package.json'));
  const { build } = await import(pathToFileURL(req.resolve('vite')));
  await build({
    root: portal,
    configFile: path.join(portal, 'vite.config.ts'),
    envDir: false,
    mode: 'production',
    build: { outDir: path.join(process.cwd(), 'dist'), emptyOutDir: true },
  });
} else {
  const cwd = mkdtempSync(path.join(root, 'scripts/p35-build-cwd-'));
  try {
    const result = await runPortalProductionBuild({
      cwd,
      commandArgs: ['--max-old-space-size=8192', script, '--child'],
    });
    console.log(
      `P35_PORTAL_BUILD exit=${result.status} mode=production canonical_config=true empty_cwd=true envDir=false`
    );
    process.exitCode = result.status;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
