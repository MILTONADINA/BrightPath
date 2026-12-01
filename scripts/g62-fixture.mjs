// INV-VERIFY-001: real checker clean/fail/restored proofs, isolated from the source tree.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const repo = resolve(import.meta.dirname, '..');
function removeFixture(root) {
  // Detector custody fixtures deliberately seal directories read-only. Restore
  // owner write access only inside our temporary tree, never follow symlinks.
  const unseal = (path) => {
    if (!lstatSync(path).isDirectory()) return;
    chmodSync(path, 0o700);
    for (const entry of readdirSync(path)) unseal(join(path, entry));
  };
  unseal(root);
  rmSync(root, { recursive: true, force: true });
}
export function fixture(t, paths = []) {
  const root = mkdtempSync(join(repo, '.g62-fixture-'));
  t.after(() => removeFixture(root));
  for (const path of paths) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    copyFileSync(join(repo, path), join(root, path));
  }
  // Floor: a proof may only run against a fixture that really holds every requested file;
  // a checker pointed at an empty or partial copy would "pass" on nothing (INV-VERIFY-010).
  const floor = paths.length;
  const copiedFiles = paths.filter((path) => lstatSync(join(root, path)).isFile());
  if (copiedFiles.length < floor) {
    throw new Error(`G6.2 fixture holds ${copiedFiles.length} of ${floor} requested files`);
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
