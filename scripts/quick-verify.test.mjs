import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const wrapper = readFileSync(new URL('./quick-verify.sh', import.meta.url), 'utf8');

function runWrapper(gateBody, cwd = tmpdir()) {
  const fixture = mkdtempSync(join(tmpdir(), 'brightpath-quick-verify-'));
  const scripts = join(fixture, 'scripts');
  mkdirSync(scripts);
  writeFileSync(join(scripts, 'quick-verify.sh'), wrapper);
  writeFileSync(join(scripts, 'ci-local-gates.sh'), gateBody);
  chmodSync(join(scripts, 'quick-verify.sh'), 0o755);
  try {
    return spawnSync('/bin/bash', [join(scripts, 'quick-verify.sh')], {
      cwd,
      encoding: 'utf8',
    });
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

test('the compatibility entry point runs the authoritative gate from its checkout', () => {
  const result = runWrapper(
    '#!/usr/bin/env bash\nprintf "authoritative:%s\\n" "$PWD"\n',
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /authoritative:.*brightpath-quick-verify-/);
});

test('a failing authoritative gate remains a failing quick verification', () => {
  const result = runWrapper('#!/usr/bin/env bash\nexit 47\n');
  assert.equal(result.status, 47);
});

test('the wrapper contains no independent success claims or swallowed test legs', () => {
  assert.match(wrapper, /exec bash scripts\/ci-local-gates\.sh/);
  assert.doesNotMatch(wrapper, /Verification Complete|npm run|FAILED.*else/);
});
