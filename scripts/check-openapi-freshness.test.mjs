import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const checker = resolve(repoRoot, 'scripts/check-openapi-freshness.mjs');

async function fixture(t, { tracked, generated, buildExit = 0 }) {
  const root = await mkdtemp(resolve(tmpdir(), 'brightpath-openapi-guard-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));

  const backend = resolve(root, 'backend');
  const nest = resolve(backend, 'node_modules/.bin/nest');
  await mkdir(dirname(nest), { recursive: true });
  await writeFile(resolve(backend, 'openapi.json'), tracked);
  await writeFile(
    nest,
    `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
if (${buildExit} !== 0) process.exit(${buildExit});
const configPath = process.argv[process.argv.indexOf('--path') + 1];
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const output = config.compilerOptions.outDir;
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(process.env.TEST_COMPILED_ENTRY, path.join(output, 'main.js'));
`,
  );
  await chmod(nest, 0o755);
  const fakeEntry = resolve(root, 'fake-main.js');
  await writeFile(
    fakeEntry,
    "require('node:fs').writeFileSync('openapi.json', process.env.TEST_GENERATED_SPEC);\n",
  );

  return spawnSync(process.execPath, [checker, '--repo-root', root], {
    encoding: 'utf8',
    env: {
      ...process.env,
      TEST_COMPILED_ENTRY: fakeEntry,
      TEST_GENERATED_SPEC: generated,
    },
  });
}

test('passes only when the tracked document equals a fresh export', async (t) => {
  const spec = '{\n  "paths": { "/current": {} }\n}\n';
  const result = await fixture(t, { tracked: spec, generated: spec });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /exactly matches a fresh deterministic export/);
});

test('an incidental edit cannot hide a stale generated contract', async (t) => {
  const result = await fixture(t, {
    tracked: '{\n  "paths": { "/old": {} },\n  "x-incidental-touch": true\n}\n',
    generated: '{\n  "paths": { "/current": {} }\n}\n',
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /backend\/openapi\.json is stale/);
  assert.match(result.stderr, /First difference at line/);
});

test('fails closed when the exporter cannot build', async (t) => {
  const spec = '{"paths":{}}\n';
  const result = await fixture(t, {
    tracked: spec,
    generated: spec,
    buildExit: 37,
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /failed with exit 37/);
});
