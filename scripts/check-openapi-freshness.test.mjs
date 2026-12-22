import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const checker = resolve(repoRoot, 'scripts/check-openapi-freshness.mjs');

async function fixture(t, { tracked, generated, buildExit = 0, rejectBackendScratch = false, requireEnv = [] }) {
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
  await writeFile(
    fakeEntry,
    "require('fixture-runtime-dependency');\n" +
      `const missing = ${JSON.stringify(requireEnv)}.filter((n) => !process.env[n]);\n` +
      "if (missing.length) { console.error('export lacks ' + missing.join(', ')); process.exit(9); }\n" +
      "require('node:fs').writeFileSync('openapi.json', process.env.TEST_GENERATED_SPEC);\n",
  );

  return spawnSync(process.execPath, [checker, '--repo-root', root], {
    encoding: 'utf8',
    env: {
      ...process.env,
      TEST_COMPILED_ENTRY: fakeEntry,
      TEST_GENERATED_SPEC: generated,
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

test('gives the export every setting the application refuses to boot without (INV-TRUTH-247)', async (t) => {
  const required = [
    'TRUST_PROXY_HOPS',
    'API_PUBLIC_URL',
    'SUPABASE_URL',
    'SUPABASE_INTERNAL_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
  ];
  // The export must not depend on what the caller's shell happens to hold.
  const ambient = required.map((name) => [name, process.env[name]]);
  for (const name of required) delete process.env[name];
  t.after(() => {
    for (const [name, value] of ambient) if (value !== undefined) process.env[name] = value;
  });
  const spec = '{"paths":{}}\n';
  const result = await fixture(t, { tracked: spec, generated: spec, requireEnv: required });

  assert.equal(result.status, 0, result.stderr);
});

// INV-TRUTH-247. The code that runs before the built application answers its first
// request: the env schema, the proxy-hop and public-URL reads of app setup, the
// Supabase client's start-up and the auth module's provider transport. Settings read
// per request refuse that request only and are not listed. BFF settings are refused
// at boot only with the BFF on, which these environments leave off.
const BOOT_READS = [
  ['server-runtime.helper.ts', /environment\.([A-Z][A-Z0-9_]+)/g],
  ['app-setup.ts', /process\.env\.([A-Z][A-Z0-9_]+)\?\.trim\(\);\n\s*if \(!value\) throw/g],
  ['supabase/supabase.service.ts', /requiredSetting\('([A-Z][A-Z0-9_]+)'\)/g],
  ['auth/provider-internal-transport.helper.ts', /SUPABASE_NOT_CONFIGURED: ([A-Z][A-Z0-9_]+)/g],
];

function bootRequiredNames() {
  const source = (file) => readFileSync(resolve(repoRoot, 'backend/src', file), 'utf8');
  const names = new Set();
  const schema = 'app-env-validation.ts';
  const imported = [...source(schema).matchAll(/from '\.\/([^']+)'/g)].map((m) => `${m[1]}.ts`);
  for (const file of [schema, ...imported]) {
    // One schema entry: its first line and the more deeply indented lines of the chain.
    for (const [, name, chain] of source(file).matchAll(/^ {2}([A-Z][A-Z0-9_]+): Joi(.*(?:\n {3,}.*)*)/gm)) {
      if (chain.includes('.required()') && !chain.includes('.when(')) names.add(name);
    }
  }
  assert.ok(names.size >= 5, `only ${names.size} required schema entries found`);
  for (const [file, pattern] of BOOT_READS) {
    const found = [...source(file).matchAll(pattern)].map((m) => m[1]);
    assert.ok(found.length > 0, `no refusing read found in ${file}: the scan is stale`);
    found.forEach((name) => names.add(name));
  }
  return [...names].sort();
}

test('every environment that boots the built application names each setting it refuses without (INV-TRUTH-247)', () => {
  const required = bootRequiredNames();
  const environments = [
    ['scripts/release-artifact-http-census.test.mjs', /const PLACEHOLDER_ENV = \{\n([^]*?)\n\};/],
    ['scripts/release-artifact-http-revocation.test.mjs', /const PLACEHOLDER_ENV = \{\n([^]*?)\n\};/],
    ['scripts/check-openapi-freshness.mjs', /cwd: exportRoot,\n([^]*?)\n {6}\},\n {4}\}\);/],
  ];
  const lacking = environments.flatMap(([file, block]) => {
    const body = block.exec(readFileSync(resolve(repoRoot, file), 'utf8'))?.[1];
    assert.ok(body, `${file}: boot environment not found`);
    const given = new Set([...body.matchAll(/^\s+([A-Z][A-Z0-9_]+):/gm)].map((m) => m[1]));
    return required.filter((name) => !given.has(name)).map((name) => `${file}: ${name}`);
  });
  assert.deepEqual(lacking, []);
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
