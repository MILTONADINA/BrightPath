#!/usr/bin/env node
/** CLI mutation proof for INV-CONTRACT-023's shrink-only debt ratchet. */
import { mkdtempSync } from './test-temp-root.mjs';
import { strict as assert } from 'node:assert';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECKER = join(REPO_ROOT, 'scripts', 'check-openapi-response-schemas.mjs');
const CURRENT_MISSING = 'GET /op-0000 200 op0000';

function openApiDocument({ missing = true } = {}) {
  const paths = {};
  for (let index = 0; index < 1_600; index += 1) {
    const suffix = String(index).padStart(4, '0');
    paths[`/op-${suffix}`] = {
      get: {
        operationId: `op${suffix}`,
        responses: {
          200: index === 0 && missing
            ? { description: 'legacy missing schema' }
            : {
                description: 'ok',
                content: {
                  'application/json': { schema: { type: 'string' } },
                },
              },
        },
      },
    };
  }
  return { openapi: '3.0.0', paths };
}

function harness(missing) {
  const root = mkdtempSync(join(tmpdir(), 'openapi-response-ratchet-'));
  mkdirSync(join(root, 'backend'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(
    join(root, 'backend', 'openapi.json'),
    `${JSON.stringify(openApiDocument())}\n`,
  );
  writeFileSync(
    join(root, 'scripts', '.openapi-response-schema-baseline.json'),
    `${JSON.stringify({ version: 1, missing: [...missing].sort() }, null, 2)}\n`,
  );
  return root;
}

function update(root) {
  const result = spawnSync(process.execPath, [CHECKER, '--update'], {
    cwd: root,
    encoding: 'utf8',
  });
  return {
    status: result.status ?? 1,
    out: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

function baselineText(root) {
  return readFileSync(
    join(root, 'scripts', '.openapi-response-schema-baseline.json'),
    'utf8',
  );
}

test('--update rejects a newly missing response schema and preserves the baseline', () => {
  const root = harness([]);
  const before = baselineText(root);
  const result = update(root);
  assert.notEqual(result.status, 0, `schema-debt growth was sealed:\n${result.out}`);
  assert.match(result.out, /response-schema debt grew by 1/);
  assert.match(result.out, new RegExp(CURRENT_MISSING.replace('/', '\\/')));
  assert.equal(baselineText(root), before);
});

test('--update seals only a strict shrink of the reviewed debt set', () => {
  const root = harness([CURRENT_MISSING, 'GET /retired 200 retired']);
  const result = update(root);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /UPDATED:.*\(1 missing schemas\)/);
  assert.deepEqual(JSON.parse(baselineText(root)), {
    version: 1,
    missing: [CURRENT_MISSING],
  });
});

test('--update is a no-write operation when the reviewed baseline is current', () => {
  const root = harness([CURRENT_MISSING]);
  const before = baselineText(root);
  const baseline = join(root, 'scripts', '.openapi-response-schema-baseline.json');
  chmodSync(baseline, 0o444);
  const result = update(root);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /UNCHANGED:.*\(1 missing schemas\)/);
  assert.equal(baselineText(root), before);
});

test('--update cannot create a missing reviewed response-schema baseline', () => {
  const root = harness([CURRENT_MISSING]);
  const baseline = join(root, 'scripts', '.openapi-response-schema-baseline.json');
  unlinkSync(baseline);
  const result = update(root);
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /cannot read an existing reviewed baseline/);
  assert.equal(existsSync(baseline), false);
});

test('--update refuses a stale native CLI publication after a stricter process lands', { timeout: 5_000 }, async () => {
  const root = harness([
    CURRENT_MISSING,
    'GET /retired-a 200 retiredA',
    'GET /retired-b 200 retiredB',
  ]);
  const stale = spawn(process.execPath, [CHECKER, '--update'], {
    cwd: root,
    env: {
      ...process.env,
      BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_PREPARE: '1',
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  let concurrentStatus = null;
  stale.stdout.on('data', (chunk) => {
    stdout += chunk;
    if (concurrentStatus !== null || !stdout.includes('RATCHET_PREPARED')) return;
    writeFileSync(
      join(root, 'backend', 'openapi.json'),
      `${JSON.stringify(openApiDocument({ missing: false }))}\n`,
    );
    const concurrent = update(root);
    concurrentStatus = concurrent.status;
    if (concurrent.status !== 0) stderr += concurrent.out;
    stale.stdin.end();
  });
  stale.stderr.on('data', (chunk) => { stderr += chunk; });
  const staleStatus = await new Promise((resolveStatus, reject) => {
    stale.once('error', reject);
    stale.once('close', resolveStatus);
  });
  assert.equal(concurrentStatus, 0, stderr);
  assert.notEqual(staleStatus, 0);
  assert.match(stderr, /changed after preparation.*stale maintenance publication/);
  assert.deepEqual(JSON.parse(baselineText(root)), { version: 1, missing: [] });
  const scriptArtifacts = readdirSync(join(root, 'scripts'));
  assert.ok(
    scriptArtifacts.length >= 1,
    'ratchet artifact corpus unexpectedly empty after concurrent maintenance',
  );
  assert.equal(
    scriptArtifacts.some((name) => name.endsWith('.ratchet-lock')),
    false,
  );
});
