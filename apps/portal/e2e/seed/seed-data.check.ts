import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const sources = readdirSync(dir)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.check.ts'))
  .map((f) => ({ f, text: readFileSync(path.join(dir, f), 'utf8') }));

describe('the seed leaves the audit trail alone', () => {
  it('never deletes, updates or truncates security_audit_events', () => {
    for (const { f, text } of sources) {
      assert.doesNotMatch(text, /(delete\s+from|update|truncate(\s+table)?)\s+(public\.)?security_audit_events/i, f);
    }
  });
  it('sends an Idempotency-Key with POST /staff instead', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.match(data, /'\/staff',[\s\S]{0,400}'Idempotency-Key': provisioningKey\(\)/);
  });
});

describe('no id from the database reaches a SQL literal unvalidated', () => {
  it('seed-data reads every id through firstId', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.match(data, /const one = .*firstId\(/);
  });
  it('the teacher setup is decided by an explicit flag, not by the truthiness of an id', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.doesNotMatch(data, /if \(x\.teacherUserId\)/);
    assert.match(data, /requireUuid\('teacher user id', x\.teacherUserId\)/);
  });
});
