// Gate [15c] (INV-STRUCT-012): the root eslint.config.mjs lints the repository's
// Node scripts under scripts/ and deploy/ and fails closed on a defect. These
// tests run the exact gate command against a scratch copy of the root config,
// so a planted script never touches the live tree.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { mkdtempSync } from './test-temp-root.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const GATES = readFileSync(join(ROOT, 'scripts/ci-local-gates.sh'), 'utf8');
const ESLINT_BIN = join(ROOT, 'node_modules/.bin/eslint');
// The gate's own arguments; asserted below to be what ci-local-gates.sh runs.
const GATE_COMMAND = 'pnpm exec eslint scripts deploy --max-warnings=0';
const GATE_ARGS = ['scripts', 'deploy', '--max-warnings=0'];

const CLEAN = [
  "import { readFileSync } from 'node:fs';",
  "export const size = (path) => readFileSync(path, 'utf8').length;",
  '',
].join('\n');

function sandbox(files) {
  const dir = mkdtempSync(join(tmpdir(), 'brightpath-scripts-lint-'));
  copyFileSync(join(ROOT, 'eslint.config.mjs'), join(dir, 'eslint.config.mjs'));
  symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), 'dir');
  writeFileSync(join(dir, 'package.json'), '{ "type": "module" }\n');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

function lint(dir) {
  return spawnSync(ESLINT_BIN, GATE_ARGS, { cwd: dir, encoding: 'utf8' });
}

test('ci-local-gates.sh runs the zero-warning scripts lint as its own fail-closed step', () => {
  const step = GATES.slice(GATES.indexOf('[15c]'), GATES.indexOf('[16]'));
  assert.ok(step.includes(`$(${GATE_COMMAND} 2>&1)`), 'gate [15c] must run the exact scripts lint command');
  assert.match(step, /SCRIPTS_LINT_STATUS=\$\?/);
  assert.match(step, /if \[ "\$SCRIPTS_LINT_STATUS" -ne 0 \]; then[\s\S]*?fail=1/);
});

test('a clean script passes and a planted undefined name fails the gate', (t) => {
  const dir = sandbox({ 'scripts/clean.mjs': CLEAN, 'deploy/selfhost/clean.mjs': CLEAN });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const clean = lint(dir);
  assert.equal(clean.status, 0, clean.stdout + clean.stderr);

  // A gate that calls an undefined helper throws only on the branch that reaches it.
  writeFileSync(
    join(dir, 'scripts/check-planted.mjs'),
    'export function verdict(rows) {\n  if (rows.length === 0) return reportMissing(rows);\n  return true;\n}\n',
  );
  const planted = lint(dir);
  assert.equal(planted.status, 1, planted.stdout + planted.stderr);
  assert.match(planted.stdout, /'reportMissing' is not defined\s+no-undef/);
});

test('an ES-module script that uses require or __dirname fails; a .cjs script may', (t) => {
  const dir = sandbox({
    'deploy/esm.mjs': "const fs = require('node:fs');\nexport const here = __dirname + String(fs);\n",
    'scripts/legacy.cjs': "const fs = require('node:fs');\nmodule.exports = { here: __dirname, fs };\n",
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = lint(dir);
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /esm\.mjs[\s\S]*'require' is not defined[\s\S]*'__dirname' is not defined/);
  assert.doesNotMatch(run.stdout, /legacy\.cjs/);
});

test('the scripts config does not lint backend, apps or packages', (t) => {
  const dir = sandbox({
    'scripts/clean.mjs': CLEAN,
    'backend/src/planted.mjs': 'export const x = undefinedEverywhere;\n',
    'apps/portal/planted.mjs': 'export const x = undefinedEverywhere;\n',
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = spawnSync(ESLINT_BIN, ['backend/src/planted.mjs', 'apps/portal/planted.mjs'], {
    cwd: dir,
    encoding: 'utf8',
  });
  // Files outside scripts/ and deploy/ match no config block: ESLint ignores them.
  assert.doesNotMatch(run.stdout, /no-undef/);
});

test('an inline eslint-disable comment cannot silence a finding', (t) => {
  const dir = sandbox({
    'scripts/hidden.mjs': '// eslint-disable-next-line no-undef\nexport const x = hiddenHelper;\n',
    'deploy/clean.mjs': CLEAN,
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = lint(dir);
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /'hiddenHelper' is not defined\s+no-undef/);
});
