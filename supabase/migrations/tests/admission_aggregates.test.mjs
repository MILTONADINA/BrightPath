import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// BP-BLUEPRINT-0190-001 (FR-001, features/feature-04-admissions.md). The admission
// aggregates (application, decision, offer, capacity, outbox) are separate tables
// that point only at each other, tenants and organizations. A foreign key to an
// enrolment, student, guardian, invoice, payment or account table would let
// receiving one admission record silently create or bind another aggregate.
const migrations = join(dirname(fileURLToPath(import.meta.url)), '..');

test('BP-BLUEPRINT-0190-001 (FR-001): admission migrations reference only admission tables, tenants and organizations', async () => {
  // Every admission aggregate migration, including the numbered follow-ups
  // (..._01_admission_*, ..._02_admission_*, ..._03_admission_*). Only the
  // tertiary feature-84 migration is excluded: it carries "admission" in its
  // name but creates its own programme catalogue, which its admission case
  // legitimately references; FR-001 binds the aggregates, not that catalogue.
  const files = (await readdir(migrations)).filter((name) =>
    /^\d{14}(?:_\d{2})?_admission_[a-z_]+\.sql$/.test(name),
  );
  assert.ok(files.length >= 13, `expected the admission migrations, found ${files.length}`);
  for (const file of files) {
    const sql = await readFile(join(migrations, file), 'utf8');
    for (const match of sql.matchAll(/REFERENCES\s+public\.(\w+)/g)) {
      const target = match[1];
      assert.ok(
        target === 'tenants' || target === 'organizations' || target.startsWith('admission_'),
        `${file} references ${target}`,
      );
    }
  }
});
