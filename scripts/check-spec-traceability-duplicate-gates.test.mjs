import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { duplicateGateProblems, parseGateIds } from './check-spec-traceability.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GATES = 'scripts/ci-local-gates.sh';

test('duplicateGateProblems names a repeated label and ignores lettered siblings', () => {
  const dup = duplicateGateProblems(parseGateIds('hr; echo "[58] a"\nhr; echo "[58] b"\n'));
  assert.equal(dup.length, 1);
  assert.match(dup[0], /\[58\].*INV-VERIFY-061/);
  assert.deepEqual(duplicateGateProblems(parseGateIds('hr; echo "[14a] a"\nhr; echo "[14b] b"\n')), []);
});

// Runs the real main() in a scratch tree whose only difference is the gates file.
function runMain(gatesSource) {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'trace-dup-'));
  try {
    for (const entry of readdirSync(ROOT)) {
      if (entry === 'scripts' || entry === '.git') continue;
      symlinkSync(join(ROOT, entry), join(dir, entry));
    }
    mkdirSync(join(dir, 'scripts'));
    for (const entry of readdirSync(join(ROOT, 'scripts'))) {
      if (join('scripts', entry) === GATES) continue;
      symlinkSync(join(ROOT, 'scripts', entry), join(dir, 'scripts', entry));
    }
    writeFileSync(join(dir, GATES), gatesSource);
    return spawnSync('node', [join(ROOT, 'scripts/check-spec-traceability.mjs')], {
      cwd: dir,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('main() fails on a duplicated gate banner label and not on the committed file', () => {
  const real = readFileSync(join(ROOT, GATES), 'utf8');
  const control = runMain(real);
  assert.doesNotMatch(control.stderr, /is declared by \d+ banners/);
  const mutated = runMain(`${real}\nhr; echo "[41] duplicate of the spec-driven gate"\n`);
  assert.notEqual(mutated.status, 0);
  assert.match(mutated.stderr, /gate label \[41\] is declared by 2 banners/);
});
