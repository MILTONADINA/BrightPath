import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const checker = resolve(repoRoot, 'scripts/check-openapi-freshness.mjs');

async function fixture(t, { tracked, generated, buildExit = 0, rejectBackendScratch = false }) {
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
if (process.env.TEST_REJECT_BACKEND_SCRATCH === '1' && !configPath.startsWith('..')) {
  console.error('freshness scratch was created under backend');
  process.exit(42);
}
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const output = config.compilerOptions.outDir;
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(process.env.TEST_COMPILED_ENTRY, path.join(output, 'main.js'));
`,
  );
  await chmod(nest, 0o755);
  const runtimeDependency = resolve(
    backend,
    'node_modules/fixture-runtime-dependency/index.js',
  );
  await mkdir(dirname(runtimeDependency), { recursive: true });
  await writeFile(runtimeDependency, 'module.exports = true;\n');
  const fakeEntry = resolve(root, 'fake-main.js');
  // The document travels in a file: the real one is larger than the environment holds.
  const exported = resolve(root, 'exported.json');
  await writeFile(exported, generated);
  await writeFile(
    fakeEntry,
    "require('fixture-runtime-dependency');\n" +
      "require('node:fs').copyFileSync(process.env.TEST_GENERATED_FILE, 'openapi.json');\n",
  );

  return spawnSync(process.execPath, [checker, '--repo-root', root], {
    encoding: 'utf8',
    env: {
      ...process.env,
      TEST_COMPILED_ENTRY: fakeEntry,
      TEST_GENERATED_FILE: exported,
      TEST_REJECT_BACKEND_SCRATCH: rejectBackendScratch ? '1' : '0',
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

test('keeps build scratch outside the fingerprinted backend tree', async (t) => {
  const spec = '{"paths":{}}\n';
  const result = await fixture(t, {
    tracked: spec,
    generated: spec,
    rejectBackendScratch: true,
  });

  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /scratch was created under backend/);
});

const ITEM = '/schools/{organizationId}/staff-records';
const PARAMETER = { name: 'organizationId', in: 'path', required: true };

/** The checker's verdict on a fresh document with this one path item. */
async function verdictOn(t, item) {
  const spec = `${JSON.stringify({ paths: { [ITEM]: item } }, null, 2)}\n`;
  return fixture(t, { tracked: spec, generated: spec });
}

test('fails a path parameter that no level declares, naming the path and the parameter', async (t) => {
  const result = await verdictOn(t, {
    get: { parameters: [{ ...PARAMETER, in: 'query' }] },
  });

  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(`GET ${ITEM}: {organizationId}`), result.stderr);
  assert.doesNotMatch(result.stdout, /PASS/);
});

test('one operation declaring the parameter does not cover its sibling', async (t) => {
  const result = await verdictOn(t, { get: { parameters: [PARAMETER] }, post: {} });

  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(`POST ${ITEM}: {organizationId}`), result.stderr);
  assert.ok(!result.stderr.includes(`GET ${ITEM}`), result.stderr);
});

test('passes a path parameter declared at path level', async (t) => {
  const result = await verdictOn(t, { parameters: [PARAMETER], get: {}, post: {} });

  assert.equal(result.status, 0, result.stderr);
});

test('passes a path parameter declared at operation level', async (t) => {
  const result = await verdictOn(t, { get: { parameters: [PARAMETER] } });

  assert.equal(result.status, 0, result.stderr);
});

test('passes the committed document', async (t) => {
  const spec = await readFile(resolve(repoRoot, 'backend/openapi.json'), 'utf8');
  const result = await fixture(t, { tracked: spec, generated: spec });

  assert.equal(result.status, 0, result.stderr);
});
