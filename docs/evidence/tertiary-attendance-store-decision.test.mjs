import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const feature = new URL('../../features/feature-85-tertiary-attendance-capture.md', import.meta.url);
const adr = new URL('../architecture/ADR/ADR-DRAFT-TERTIARY-ATTENDANCE-AGGREGATE.md', import.meta.url);

test('aggregate reconciliation is decided without admitting tertiary attendance', () => {
  const text = readFileSync(feature, 'utf8');
  assert.doesNotMatch(text, /OPEN: aggregate reconciliation decision|OPEN: engineering lead with domain review|decide whether `attendance_records`/);
  for (let i = 1; i <= 12; i++) assert.ok(text.includes(`**FR-${String(i).padStart(3, '0')}**`));
  assert.match(text, /A separate course-attendance aggregate/);
  assert.match(text, /All 10 requirements.*disabled/);
  const note = readFileSync(adr, 'utf8');
  for (const term of ['Status: DRAFT', 'tenant_id', 'organization_id', 'sealed', 'reason', 'audit', 'school attendance', 'tables']) assert.ok(note.includes(term), term);
});
