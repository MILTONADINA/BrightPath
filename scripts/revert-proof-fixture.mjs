// INV-VERIFY-001: exercise the authoritative checker on disk-backed inputs.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function fixtureRestoreProof(t, label, violating, clean, check) {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-revert-proof-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const input = join(root, 'input.json');
  const run = (value) => {
    writeFileSync(input, JSON.stringify(value));
    return check(JSON.parse(readFileSync(input, 'utf8')));
  };
  assert.deepEqual(run(clean), [], `${label}: initial clean fixture`);
  const failures = run(violating);
  assert.ok(
    Array.isArray(failures) && failures.length > 0,
    `${label}: planted violation must fail the authoritative checker`
  );
  assert.deepEqual(run(clean), [], `${label}: restored fixture`);
  t.diagnostic(`G6.2 ${label}: clean PASS; planted violation FAIL; restore PASS`);
}
