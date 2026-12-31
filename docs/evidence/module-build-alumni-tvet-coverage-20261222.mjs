// Source-bound local diagnostic, not a canonical convergence or release receipt.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../..');
const coverage = (name) => JSON.parse(readFileSync(join(process.env.TMPDIR, name, 'coverage-final.json'), 'utf8'));
const base = coverage('cov-tvet-r4-base-1222');
const final = coverage('cov-tvet-r4-final-1222');
const ratio = (data) => {
  const counts = Object.values(data).flatMap((file) => Object.values(file.s));
  return [counts.filter((n) => n > 0).length, counts.length];
};
const [bc, bt] = ratio(base);
const [fc, ft] = ratio(final);
assert.ok(fc * bt >= bc * ft, 'Module statement coverage must not fall');
console.log(`PASS TVET statement coverage non-regression: base ${bc}/${bt}; final ${fc}/${ft}`);
const files = ['tvet-producer-submission.types.ts', 'tvet-producer-submission.helper.ts',
  'tvet-invalidation-review.helper.ts', 'tvet-governed-producers.service.ts'];
let statements = 0;
let functions = 0;
for (const file of files) {
  const data = final[resolve(root, 'backend/src/tvet/competency', file)];
  assert.ok(data, `Missing coverage: ${file}`);
  for (const [id, n] of Object.entries(data.s)) {
    assert.ok(n > 0, `${file}:${data.statementMap[id].start.line} uncovered statement`);
    statements++;
  }
  for (const [id, n] of Object.entries(data.f)) {
    assert.ok(n > 0, `${file}:${data.fnMap[id].loc.start.line} uncovered function`);
    functions++;
  }
}
const awardPath = resolve(root, 'backend/src/tvet/competency/tvet-competency-awards.helper.ts');
const awardSource = readFileSync(awardPath, 'utf8').split('\n');
const guardLine = awardSource.findIndex((line) => line.includes('assertCompetencyPublicationCurrent(row.definition)')) + 1;
assert.ok(guardLine > 0);
const importLine = awardSource.findIndex((line) => line.startsWith('import { assertCompetencyPublicationCurrent }')) + 1;
assert.ok(importLine > 0);
const awardCoverage = final[awardPath];
const guardStatements = Object.entries(awardCoverage.statementMap).filter(([, loc]) => [guardLine, importLine].includes(loc.start.line));
assert.ok(guardStatements.length > 0);
for (const [id] of guardStatements) assert.ok(awardCoverage.s[id] > 0);
statements += guardStatements.length;
console.log(`PASS changed TVET lifecycle coverage: ${statements} statements / ${functions} new functions covered; award adoption guard covered; uncovered changed lines: none`);
const moduleText = readFileSync(join(root, 'backend/src/tvet/tvet.module.ts'), 'utf8');
assert.ok(!moduleText.includes('TvetGovernedProducersService'));
console.log('HANDOFF module_registration_needed: TvetGovernedProducersService and TVET_PRODUCER_APPROVERS remain unregistered in backend/src/tvet/tvet.module.ts');
const serviceText = readFileSync(join(root, 'backend/src/tvet/competency/tvet-governed-producers.service.ts'), 'utf8');
assert.ok(!serviceText.includes('@Controller'));
console.log('HANDOFF catalogue_entries_needed: submission, independent review, request history, rule history and invalidation review operations need owner routes, projections and release catalogue admission; no HTTP controller added');
const runnerText = readFileSync(join(root, 'scripts/run-r124-finance-postgres-regression.sh'), 'utf8');
assert.ok(runnerText.includes('if ! docker run --detach --rm'));
console.log('NOT RUN real-PostgreSQL regression: scripts/run-r124-finance-postgres-regression.sh starts Docker; this task explicitly forbids Docker');
