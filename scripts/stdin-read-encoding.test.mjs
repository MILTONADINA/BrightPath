// Spec clause: INV-VERIFY-050 (CI checks read stdin as a Buffer, never through the native UTF-8 fast path).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// `readFileSync(0, 'utf8')` takes Node's native readFileUtf8 path. On the Linux runners a
// ~1 MiB pipe read through it corrupts the glibc heap; the process dies later, at an
// unrelated free(), with `free(): invalid next size (normal)`. Measured in the runner image
// on Node 24.21.0 (CI's own build): 19/900 crashes with the encoded read, 0/660 with
// `readFileSync(0).toString('utf8')`. The Buffer form reads in JS chunks and decodes after.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SELF = 'scripts/stdin-read-encoding.test.mjs';
const SCANNED = /\.(mjs|cjs|js|ts|tsx|sh|py)$/;
const ENCODED_STDIN = /readFileSync\(\s*(?:0|process\.stdin\.fd|(['"])\/dev\/stdin\1)\s*,/;

export const violations = (file, src) =>
  src
    .split('\n')
    .flatMap((line, i) => (ENCODED_STDIN.test(line) ? [`${file}:${i + 1} ${line.trim()}`] : []));

const fs0 = 'readFileSync(0';
test('fixture: encoded fd 0, stdin.fd and /dev/stdin reads are rejected', () => {
  for (const src of [
    `x = ${fs0}, 'utf8');`,
    `x = ${fs0},"utf8");`,
    `x = ${fs0}, { encoding: 'utf8' });`,
    "x = readFileSync(process.stdin.fd, 'utf8');",
    "x = require('fs').readFileSync('/dev/stdin','utf8');",
    "\"const v=JSON.parse(fs.readFileSync(0,'utf8'));\"",
  ]) {
    assert.equal(violations('x.mjs', src).length, 1, src);
  }
});
test('fixture: Buffer reads and other fds or paths are accepted', () => {
  for (const src of [
    `x = ${fs0}).toString('utf8');`,
    "x = readFileSync('/dev/stdin').toString('utf8');",
    "x = readFileSync(10, 'utf8');",
    "x = readFileSync(path, 'utf8');",
  ]) {
    assert.deepEqual(violations('x.mjs', src), [], src);
  }
});

const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\0')
  .filter((f) => SCANNED.test(f) && f !== SELF && !f.includes('node_modules/'));

test('floor: the scan covers the tracked scripts and hooks', () => {
  assert.ok(files.length >= 9000, `only ${files.length} files scanned`);
  for (const f of ['scripts/portal-typecheck-source-membership.mjs', '.claude/hooks/module-spec-runner.mjs']) {
    assert.ok(files.includes(f), `${f} not scanned`);
  }
});

test('no tracked file reads stdin through an encoded readFileSync', () => {
  const bad = files.flatMap((f) => violations(f, readFileSync(join(root, f), 'utf8')));
  assert.deepEqual(bad, []);
});

test('the large-input typecheck readers use the Buffer form', () => {
  for (const f of ['scripts/portal-typecheck-source-membership.mjs', 'scripts/portal-typecheck-diagnostics.mjs']) {
    assert.match(readFileSync(join(root, f), 'utf8'), /readFileSync\(0\)\.toString\('utf8'\)/, f);
  }
});
