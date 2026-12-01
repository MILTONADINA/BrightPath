// INV-VERIFY-001: real checker clean/fail/restored proofs, isolated from the source tree.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const repo = resolve(import.meta.dirname, '..');
export function fixture(t, paths = []) {
  const root = mkdtempSync(join(repo, '.g62-fixture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of paths) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    copyFileSync(join(repo, path), join(root, path));
  }
  return root;
}
export function put(root, path, text) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}
export function run(root, command, args, env = {}) {
  const result = spawnSync(command, args, {
    cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', TMPDIR: root, ...env },
  });
  assert.ifError(result.error);
  return { code: result.status, output: result.stdout + result.stderr };
}
export function proof(t, label, execute, mutate, restore, message) {
  const clean = execute();
  assert.equal(clean.code, 0, clean.output);
  mutate();
  const bad = execute();
  assert.equal(bad.code, 1, bad.output);
  assert.match(bad.output, message);
  restore();
  const restored = execute();
  assert.equal(restored.code, 0, restored.output);
  t.diagnostic(`G6.2 ${label}: clean rc=0; planted rc=1; restored rc=0; ${bad.output.split('\n').find((line) => message.test(line))}`);
}
export function source(root, path) { return readFileSync(join(root, path), 'utf8'); }
