import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// GitHub runs `run:` steps with `bash -e`. There `out=$(cmd)` followed by `rc=$?` never reaches
// the rc line when cmd fails: the step exits silently, so a failing proof prints no FAIL line and
// no output. Capture as `rc=0; out=$(cmd) || rc=$?` instead.
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows');
const DEAD_RC = /^(\s*)\w+=\$\(.*\)\s*\n\1rc=\$\?\s*$/m;

export function deadExitCaptures(src) {
  const hits = [];
  const re = new RegExp(DEAD_RC.source, 'gm');
  for (let m; (m = re.exec(src)); ) hits.push(src.slice(0, m.index).split('\n').length);
  return hits;
}

test('detector flags the bash -e dead rc capture and accepts the safe form', () => {
  assert.deepEqual(deadExitCaptures('  run: |\n    out=$(node --test x 2>&1)\n    rc=$?\n'), [2]);
  assert.deepEqual(deadExitCaptures('  run: |\n    rc=0\n    out=$(node --test x 2>&1) || rc=$?\n'), []);
});

// pr-spec-contract.yml is a digest-pinned trust root (scripts/test-verification-workflow-guards.py);
// changing it needs an owner-reviewed digest update. Its dead capture still fails closed (the step
// exits non-zero), it only loses the failure output. Remove this exception with that update.
const TRUST_ROOT_EXCEPTIONS = new Set(['pr-spec-contract.yml']);
const files = readdirSync(dir).filter((f) => f.endsWith('.yml') && !TRUST_ROOT_EXCEPTIONS.has(f));
test('workflows exist', () => assert.ok(files.length > 10));
for (const f of files) {
  test(`${f}: no command-substitution exit capture that bash -e makes dead`, () => {
    assert.deepEqual(deadExitCaptures(readFileSync(join(dir, f), 'utf8')), [], `dead rc capture at line(s) in ${f}`);
  });
}
