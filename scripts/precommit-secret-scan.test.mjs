import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';

const hook = resolve('.husky/pre-commit');

function runFixture(relativePath, contents) {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-secret-hook-'));
  const targetHook = join(root, '.husky/pre-commit');
  mkdirSync(dirname(targetHook), { recursive: true });
  cpSync(hook, targetHook);
  chmodSync(targetHook, 0o755);
  const target = join(root, relativePath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, contents);
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: root }).status, 0);
  assert.equal(spawnSync('git', ['add', relativePath], { cwd: root }).status, 0);
  return spawnSync('sh', [targetHook], { cwd: root, encoding: 'utf8' });
}

const secret = ['sb', '_secret_', 'abcdefghijklmnopqrstuvwxyz012345'].join('');

for (const relativePath of [
  'docs/leak.md',
  'notes/leak.txt',
  'config/service.example',
  'src/runtime.ts',
]) {
  test(`rejects a staged credential in ${relativePath}`, () => {
    const result = runFixture(relativePath, `serviceCredential=${secret}\n`);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Staged changes appear to contain secrets/);
  });
}

test('allows a staged environment lookup without a credential value', () => {
  const result = runFixture(
    'docs/safe.md',
    'Use process.env.SUPABASE_SERVICE_ROLE_KEY at runtime.\n',
  );
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /secret scan passed/);
});
