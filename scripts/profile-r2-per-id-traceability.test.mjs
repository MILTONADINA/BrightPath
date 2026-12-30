// Spec clause: INV-VERIFY-212. The generated PROFILE-R2 per-ID traceability file MUST equal
// what scripts/profile-r2-per-id-traceability.mjs derives from the profile, the register, the
// classification comparison and the loaded release catalogue. The earlier hand-written draft
// (PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md) had no generator and cited line numbers that
// later edits could silently invalidate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { INPUTS, OUTPUT, ROOT, checkAt, readComparison, readListA, readRegister, render } from './profile-r2-per-id-traceability.mjs';

const digest = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

function copyTree(t) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'bp-per-id-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const p of [...Object.values(INPUTS), OUTPUT]) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    cpSync(join(ROOT, p), join(dir, p));
  }
  return dir;
}

test('the committed per-ID traceability file is fresh (CHECK OK) and the check writes nothing', () => {
  const before = digest(join(ROOT, OUTPUT));
  assert.equal(checkAt(), 'CHECK OK');
  assert.equal(digest(join(ROOT, OUTPUT)), before);
});

test('a changed register cell, a changed catalogue requirement or a hand edit is CHECK DRIFT', (t) => {
  const dir = copyTree(t);
  assert.equal(checkAt(dir), 'CHECK OK');
  const reg = join(dir, INPUTS.register);
  const csv = readFileSync(reg, 'utf8');
  const line = csv.split('\n').find((l) => l.includes(',BP-LEARNER-ONBOARD-001,'));
  assert.ok(line && line.includes('PENDING'));
  writeFileSync(reg, csv.replace(line, line.replace(/PENDING(?=[^,]*$)/, 'APPLIES')));
  assert.match(checkAt(dir), /^CHECK DRIFT/);
  cpSync(join(ROOT, INPUTS.register), reg);
  const cat = join(dir, INPUTS.catalogue);
  const ts = readFileSync(cat, 'utf8');
  assert.ok(ts.includes("requirement_id: 'BP-ENROLMENT-BATCH-001'"));
  writeFileSync(cat, ts.replace("requirement_id: 'BP-ENROLMENT-BATCH-001'", "requirement_id: 'BP-ENROLMENT-CREATE-001'"));
  assert.match(checkAt(dir), /^CHECK DRIFT/);
  cpSync(join(ROOT, INPUTS.catalogue), cat);
  const out = join(dir, OUTPUT);
  writeFileSync(out, readFileSync(out, 'utf8').replace('| 791 | PENDING |', '| 791 | APPLIES |'));
  assert.match(checkAt(dir), /^CHECK DRIFT/);
  cpSync(join(ROOT, OUTPUT), out);
  assert.equal(checkAt(dir), 'CHECK OK');
});

test('inputs that cannot be read faithfully are refused, never rendered as empty', () => {
  const texts = Object.fromEntries(Object.entries(INPUTS).map(([k, p]) => [k, readFileSync(join(ROOT, p), 'utf8')]));
  assert.equal(readListA(texts.profile).length, 55);
  assert.equal(readComparison(texts.comparison).length, 19);
  assert.ok(readRegister(texts.register).size > 700);
  assert.throws(() => readListA(texts.profile.replace('### A. Proposed ENABLED (55)', '### A. Proposed ENABLED (54)')), /list A states 54/);
  assert.throws(() => readComparison(texts.comparison.replace('| 19 | Control /', '| 20 | Control /')), /expected 1\.\.19/);
  assert.throws(() => readRegister(`${texts.register.replace(/\n?$/, '\n')}a,b\n`), /has 2 fields/);
  assert.throws(
    () => render({ texts: { ...texts, profile: texts.profile.replace('`BP-ENROLMENT-BATCH-001` |', '`BP-NO-SUCH-001` |') }, entries: [] }),
    /BP-NO-SUCH-001 has no register row/,
  );
});
