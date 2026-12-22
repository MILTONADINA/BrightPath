// Reproducible PARTIAL ledger. Classifications are confined to the four reviewed files.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { base, head, inventory, declarations, match } from './gate11-deleted-tests-audit-20261221.mjs';

const require = createRequire(resolve('package.json'));
const ts = require('typescript');
const prefix = 'docs/evidence/gate11-deleted-tests-';
const verification = JSON.parse(readFileSync(`${prefix}verification-20261221.json`, 'utf8'));
const mutations = JSON.parse(readFileSync(`${prefix}mutation-results-20261221.json`, 'utf8'));
const checks = JSON.parse(readFileSync(`${prefix}checks-20261221.json`, 'utf8'));
const files = inventory();
const reviewedCount = 4;
const tally = { folded: 0, renamed: 0, deleted_with_reason: 0, deleted_without_reason: 0 };
const restored = [];
const read = (path) => readFileSync(path, 'utf8');
const sourceHead = execFileSync('git', ['rev-parse', head], { encoding: 'utf8' }).trim();
const detector = checks.find((row) => row.name === 'detector');
assert.equal(detector.exit_code, 0);
assert.equal(detector.output.trim(), '175');
assert.equal(checks.find((row) => row.name === 'vacuity').exit_code, 0);
assert.equal(checks.find((row) => row.name === 'lint').exit_code, 0);
assert.equal(mutations.samples.length, 20);

function table(file, text, variable) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const arrays = [];
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === variable) {
      let value = node.initializer;
      if (value && ts.isArrowFunction(value)) value = value.body;
      if (value && ts.isArrayLiteralExpression(value)) arrays.push(value);
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  assert.equal(arrays.length, 1, `unique ${variable} table required in ${file}`);
  return arrays[0].elements.map((row) => {
    assert.ok(ts.isArrayLiteralExpression(row));
    assert.ok(ts.isStringLiteralLike(row.elements[0]));
    return { name: row.elements[0].text, line: sf.getLineAndCharacterOfPosition(row.getStart(sf)).line + 1, source: row.getText(sf) };
  });
}
function testWithTitle(now, title) {
  const candidates = now.filter((row) => row.title === title);
  assert.equal(candidates.length, 1, `unique assertion-bearing test required: ${title}`);
  assert.ok(candidates[0].assertions.length);
  return candidates[0];
}
function inputShape(title) {
  if (title.includes('falsy tenant/sub')) return 'falsy';
  if (/user[- ]empty$/.test(title)) return 'empty';
  assert.match(title, /user absent|null/);
  return 'absent';
}
const rowKeys = { exams: 'handlers', hod: 'routes', lab: 'routes', attendance: 'identityRoutes' };
const shapeKeys = { exams: 'shapes', hod: 'NO_TENANT', lab: 'tenantlessRequests', attendance: 'IDENTITY_SHAPES' };
const shapeNames = {
  exams: { absent: 'user absent', falsy: 'falsy tenant/sub', empty: 'empty user object' },
  hod: { absent: 'user absent', falsy: 'falsy tenant/sub', empty: 'user empty' },
  lab: { absent: 'user absent', falsy: 'falsy tenant/sub', empty: 'user truly empty' },
  attendance: { absent: 'user absent', falsy: 'falsy tenant/sub', empty: 'user empty' },
};
const testTitles = {
  exams: '`${name} — ${label} → ForbiddenException, nothing reached`',
  hod: '%s refuses with 403 and never reaches the service',
  lab: '%s is refused with 403 Tenant context required and never reaches the service',
  attendance: '%s is refused and never reaches the service',
};
const constructionTargets = {
  exams: 'ExamsController > createSession > should delegate to examsService.createSession with JWT tenant_id',
  hod: 'HodController > findMyDepartment > should find the current HOD department',
  lab: 'LabController > findEquipment > should get equipment by id',
  attendance: 'AttendanceController > createRecord > should delegate to service',
};
function compact({ title, path, occurrence, line, direct }) { return { title, path, occurrence, line, direct }; }
const allFiles = files.map((file, index) => {
  const module = file.file.split('/')[2];
  const working = read(file.file);
  const now = declarations(file.file, working);
  const kept = file.before.map((old) => [old, match(old, file.after)]).filter(([, current]) => current);
  const common = {
    rank: file.rank, file: file.file, status: index < reviewedCount ? 'DONE' : 'UNREVIEWED',
    counts: { base: file.before.length, launch_head: file.after.length, after_restores: now.length,
      direct_base: file.literalTestsBefore, direct_head: file.literalTestsAfter,
      declarations_net_lost: file.lost, retained_by_matching_rule: kept.length,
      retained_body_text_unchanged: kept.filter(([old, current]) => old.body === current.body).length,
      retained_body_text_changed: kept.filter(([old, current]) => old.body !== current.body).length,
      unmatched: file.gone.length },
    declarations_at_base: file.before.map(compact), declarations_at_launch_head: file.after.map(compact),
    declarations_after_restores: now.map(compact),
  };
  if (index >= reviewedCount) return { ...common, removed: file.gone.map((old) => ({ ...compact(old), review: 'UNREVIEWED' })) };
  const executed = verification.tests.find((test) => test.spec === file.file.replace('backend/', ''));
  assert.equal(executed.exit, 0);
  const routeRows = table(file.file, working, rowKeys[module]);
  const shapes = table(file.file, working, shapeKeys[module]);
  const matrix = testWithTitle(now, testTitles[module]);
  const removed = file.gone.map((old) => {
    if (old.title === 'should be defined') {
      const target = now.find((row) => row.path === constructionTargets[module]);
      assert.ok(target?.assertions.length);
      assert.ok(executed.executed.includes(target.path.replaceAll(' > ', ' ')));
      tally.deleted_with_reason++;
      return { ...compact(old), disposition: 'DELETED WITH REASON',
        reason: 'Construction/existence is subsumed by this successful controller method invocation with observable result/delegation assertions; retaining a definition-only test would not add behavior.',
        target: { file: file.file, line: target.line, title: target.path, assertions: target.assertions } };
    }
    const method = old.title.split(' ')[0];
    const shape = inputShape(old.title);
    const wasUnexplained = (module === 'lab' && shape === 'empty') || (module === 'attendance' && ['getStudentStats', 'getClassStats', 'getSchoolStats', 'getTeacherStats', 'getTrends'].includes(method));
    if (module === 'attendance' && wasUnexplained) {
      const suffix = shape === 'empty' ? 'user-empty' : 'null';
      const literalTitle = method === 'getTeacherStats' ? `${method} ${suffix}` : `%s ${suffix}`;
      const target = testWithTitle(now, literalTitle);
      const fullName = `AttendanceController restored stats identity characterizations (not an authorization approval) ${method} ${suffix}`;
      assert.ok(executed.executed.includes(fullName));
      const rows = method === 'getTeacherStats' ? [] : table(file.file, working, 'statsCases');
      const restoredRow = rows.find((row) => row.name === method);
      tally.deleted_without_reason++;
      restored.push({ file: file.file, oldLine: old.line, oldTitle: old.title, title: fullName, testLine: target.line, rowLine: restoredRow?.line });
      return { ...compact(old), disposition: 'DELETED WITHOUT REASON', resolution: 'RESTORED',
        reason: 'Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior.',
        behavior: shape === 'absent' ? 'TypeError before any service call' : method === 'getTeacherStats' ? 'ForbiddenException before the teacher stats service' : 'Exact sentinel return and exact call arguments, including undefined actor',
        target: { file: file.file, line: target.line, rowLine: restoredRow?.line, title: fullName, assertions: target.assertions } };
    }
    const key = module === 'lab' && method === 'findEquipment' ? 'findEquipmentById' : method;
    const row = routeRows.find((entry) => entry.name === key);
    assert.ok(row, `reviewed method ${method} must have a concrete row`);
    const label = shapeNames[module][shape];
    const shapeRow = shapes.find((entry) => entry.name === label);
    assert.ok(shapeRow);
    let fullName;
    if (module === 'exams') fullName = `ExamsController missing / falsy / empty identity is refused before any service call ${method} — ${label} → ForbiddenException, nothing reached`;
    if (module === 'hod') fullName = `HodController request with ${label} ${method} refuses with 403 and never reaches the service`;
    if (module === 'lab') fullName = `LabController caller: ${label} ${key} is refused with 403 Tenant context required and never reaches the service`;
    if (module === 'attendance') fullName = `AttendanceController request with ${label} ${method} is refused and never reaches the service`;
    assert.ok(executed.executed.includes(fullName), `folded row was not executed: ${fullName}`);
    tally[wasUnexplained ? 'deleted_without_reason' : 'folded']++;
    if (wasUnexplained) restored.push({ file: file.file, oldLine: old.line, oldTitle: old.title, title: fullName, testLine: matrix.line, rowLine: row.line, shapeLine: shapeRow.line });
    return { ...compact(old), disposition: wasUnexplained ? 'DELETED WITHOUT REASON' : 'FOLDED',
      ...(wasUnexplained ? { resolution: 'RESTORED', reason: 'The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route.' } : {}),
      identity_shape: shape, original_method: method,
      input_equivalence: 'Same handler and missing/falsy tenant-or-actor refusal. Historical null titles passed an absent user object, not a null request. Route ids, DTO/query objects, unused id/tenantId aliases, and optional arguments were standardized; their value equivalence is NOT claimed. Reviewed controller source refuses before using them or calling a service.',
      target: { file: file.file, line: matrix.line, rowLine: row.line, shapeLine: shapeRow.line, title: fullName, call: row.source, assertions: matrix.assertions } };
  });
  assert.equal(removed.length + kept.length, file.before.length);
  assert.equal(file.renamed.length, 0);
  return { ...common, removed };
});
assert.equal(restored.length, tally.deleted_without_reason);
assert.equal(restored.length, 23);
const remaining = allFiles.slice(reviewedCount);
const reviewedGone = allFiles.slice(0, reviewedCount).reduce((n, file) => n + file.removed.length, 0);
assert.equal(Object.values(tally).reduce((n, value) => n + value, 0), reviewedGone);

// The only edit after the passing spec runs is Prettier's type-union spelling.
const attendancePath = 'backend/src/attendance/attendance.controller.spec.ts';
const formatted = read(attendancePath);
const formattedUnion = "    type StatsMethod =\n      'getStudentStats' | 'getClassStats' | 'getSchoolStats' | 'getTrends';";
const testedUnion = "    type StatsMethod =\n      | 'getStudentStats'\n      | 'getClassStats'\n      | 'getSchoolStats'\n      | 'getTrends';";
assert.ok(formatted.includes(formattedUnion));
const transpile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, sourceMap: false } }).outputText;
assert.equal(transpile(formatted), transpile(formatted.replace(formattedUnion, testedUnion)));
console.log('GATE11 POSTRUN_FORMAT_EQUIVALENT PASS: attendance emitted JavaScript unchanged');
const guardPaths = ['scripts/count-assertion-free-specs.py', 'scripts/assertion-free-spec-ratchet.sh', 'scripts/portal-vacuous-test-ratchet.sh', 'backend/.assertion-free-spec-baseline', 'backend/.vacuous-test-baseline'];
assert.equal(execFileSync('git', ['diff', head, '--', ...guardPaths], { encoding: 'utf8' }), '');
console.log('GATE11 GUARDS_UNCHANGED PASS: detectors, floors, baselines and vacuity ratchet match launch head');
const summary = {
  verdict: 'PARTIAL', source_base: base, source_head: sourceHead,
  files_done: allFiles.slice(0, reviewedCount).map((row) => row.file), files_left: remaining.map((row) => row.file),
  ...tally, totals_scope: 'Only removed declarations in the four DONE files, at launch head before restores. Unreviewed is not deleted-without-reason.',
  deleted_without_reason_after_restores_in_reviewed_files: 0,
  restored: { count: restored.length, files: [...new Set(restored.map((row) => row.file))], cases: restored },
  detector_count_after: Number(detector.output.trim()),
  folded_sample: { held: mutations.samples.length, of: 20, rule: mutations.rule, rows: mutations.samples.map(({ oldLine, oldTitle, currentTitle, source, method, replacement, failingLine, command, testsLine }) => ({ oldLine, oldTitle, currentTitle, source, method, replacement, failingLine, command, testsLine })) },
  tests: verification.tests.map(({ command, lastLine, testsLine, coverage }) => ({ command, lastLine, testsLine, coverage })),
  coverage_scope: 'Focused single-controller-spec coverage over the module production-source denominator; same selectors/collection on base and working tree. Not the whole module test battery and not the canonical whole-backend receipt.',
  coverage: { lab: { base: mutations.baseline.coverage, after: verification.tests.find((row) => row.spec.includes('/lab/')).coverage }, attendance: { base: verification.baseline.coverage, after: verification.tests.find((row) => row.spec.includes('/attendance/')).coverage }, changed_production_lines: [] },
  commits: [], commit_note: 'This ledger is committed with the change; the final worker report supplies the resulting commit id without a self-referential file edit.',
  follow_ups: [{ file: 'backend/src/attendance/attendance-stats.controller.ts', methods: ['getStudentStats', 'getClassStats', 'getSchoolStats', 'getTrends'], lines: [61, 84, 100, 143],
    finding: 'Direct empty-user invocations delegate an undefined actor instead of a typed unauthorized refusal. This is method-boundary evidence, not proof of an HTTP guard bypass. No product source was changed.',
    command: verification.followUpProbe.command, result: verification.followUpProbe.testsLine,
    failing_line: verification.followUpProbe.failed[0].failureMessages.join('\n').split('\n').find((row) => /attendance.controller.spec.ts:\d+:\d+/.test(row))?.trim(),
    disposition: 'OUT-OF-LANE product follow-up; additive scratch expectations fail, permanent restored tests characterize the existing observable behavior.' }],
  unrun: ['Behavior-by-behavior review/restoration of the remaining 135 files', 'Whole backend suite and canonical Docker receipt (prohibited in this lane)', 'Whole-module test batteries (single-spec-only lane)', 'Build and backend tsc (no production source changed)', 'Docker, hosted services, migrations and generated contracts (not authorized)'],
};
const ledger = { ...summary, definitions: {
  order: 'Descending net all-declaration loss, then descending direct-declaration loss, then English file collation; the last file has only a direct-declaration loss.',
  declaration: 'One AST it/test callback, including each/modifier forms; a loop declaration is counted once, not once per runtime case.',
  matching: 'Exact describe/test path plus occurrence, otherwise a unique same-file title equal to or extended from the old title by em-dash/arrow. This reproduces the prior probe, not a behavior-equivalence classifier.',
  rewritten: 'retained_body_text_changed counts body-text changes, including formatting; it is not an assertion-strength or coverage claim.',
}, reviewed_removed_declarations: reviewedGone, unreviewed_removed_declarations: remaining.reduce((n, row) => n + row.removed.length, 0), checks, files: allFiles };
writeFileSync(`${prefix}20261221.json`, JSON.stringify(ledger, null, 2) + '\n');
const md = [
  '# Gate [11] removed-declaration ledger — 2026-12-21', '',
  `Status: PARTIAL. ${reviewedCount} of ${allFiles.length} files reviewed at a file boundary; ${remaining.length} remain. No floor decision or release approval is claimed.`, '',
  `Base: ${base}. Launch head: ${sourceHead}. The JSON companion inventories every declaration (title, full describe path, occurrence, line, direct/each form) at both refs and after the restores for every file.`, '',
  '## Reviewed totals and restores', '',
  `At launch head, over ${reviewedGone} unmatched declarations in the four reviewed files: FOLDED ${tally.folded}; RENAMED ${tally.renamed}; DELETED WITH REASON ${tally.deleted_with_reason}; DELETED WITHOUT REASON ${tally.deleted_without_reason}.`, '',
  `All ${restored.length} reviewed unexplained cases are restored: 13 lab empty-user cases and 10 attendance stats cases. Remaining unexplained in reviewed files: 0. The other files are UNREVIEWED, never silently credited to any of the four categories.`, '',
  'Lab restoration adds a genuinely empty user shape; the old shape labelled user empty actually carried sub/userId. The existing actor-present/no-tenant row and all assertions remain. Attendance restores characterize five absent-user TypeErrors, four exact undefined-actor delegations/returns, and one typed teacher-scope refusal. These are not approval of the product behavior.', '',
  '## Matching and equivalence limits', '',
  ledger.definitions.matching, '', ledger.definitions.declaration, '',
  'FOLDED here credits the same handler and identity-refusal behavior, not byte-identical arguments. Old titles saying null passed an object with no user. Typed DTOs, ids, optional arguments and irrelevant identity aliases differ in places. Reviewed controllers reject the missing tenant/actor before consuming these values or invoking services. The row and shape locations plus the assertion-bearing callback are given separately. This does not assert successful-path or HTTP/guard equivalence.', '',
  '## All files, largest declaration loss first', '',
  'Full declaration-name inventories are in the JSON arrays declarations_at_base, declarations_at_launch_head and declarations_after_restores for each row below.', '',
  '| Rank | File | Base → launch → restored declarations | Retained (body unchanged / changed) | Gone | Review |',
  '| ---: | --- | ---: | ---: | ---: | --- |',
];
for (const file of allFiles) md.push(`| ${file.rank} | ${file.file} | ${file.counts.base} → ${file.counts.launch_head} → ${file.counts.after_restores} | ${file.counts.retained_body_text_unchanged} / ${file.counts.retained_body_text_changed} | ${file.counts.unmatched} | ${file.status} |`);
for (const file of allFiles.slice(0, reviewedCount)) {
  md.push('', `## ${file.rank}. ${file.file}`, '', '| Base line and title | At-head disposition | Assertion-bearing replacement / reason |', '| --- | --- | --- |');
  for (const row of file.removed) {
    const target = row.target;
    const location = `${target.file}:${target.line}${target.rowLine ? `; row :${target.rowLine}` : ''}${target.shapeLine ? `; shape :${target.shapeLine}` : ''}`;
    md.push(`| ${row.line}: ${row.title.replaceAll('|', '\\|')} | ${row.disposition}${row.resolution ? ' → RESTORED' : ''} | ${location}; ${target.title.replaceAll('|', '\\|')}${row.reason ? ` — ${row.reason}` : ''} |`);
  }
}
md.push('', '## Twenty fixed-rule FOLDED mutation rows', '', mutations.rule, '',
  'For each pair of rows, replace only the named production method body in an owned scratch archive with return { wrong: true };. Each named row must fail its actual assertion; runtime/module errors and unselected failures are rejected. Production bytes are restored after each run. Then one complete, unmodified exams spec run executes and passes all twenty rows. No test assertion was mutated.', '',
  '| Base line / title | Mutated source method | Expected failing assertion location |', '| --- | --- | --- |');
for (const row of summary.folded_sample.rows) md.push(`| ${row.oldLine}: ${row.oldTitle} | ${row.source}::${row.method} | ${row.failingLine} |`);
md.push('', '## Verification and explicit limits', '',
  'Every command and raw result is retained in the verification, mutation-results and checks JSON companions. Passing runs were not repeated. The only edit after them was Prettier type-union spelling in attendance; the report generator proves emitted JavaScript equal before/after that spelling.', '');
for (const test of summary.tests) md.push(`- ${test.testsLine} — ${test.command}`);
md.push('', `Detector: ${summary.detector_count_after}, from ${detector.command}. This is a measurement with the requested minimum-block argument 0, not the live ratchet verdict.`, '',
  checks.find((row) => row.name === 'floor').lastLine, '',
  'The live floor remains 2075. Neither detector, wrapper, floor, baseline nor vacuity ratchet changed. No ratchet update command was run.', '',
  'Focused spec statement coverage: lab 61.39% → 61.39%; attendance 16.38% → 16.38%. These are NOT whole-module-suite or canonical whole-backend percentages. The identical single-file selector and production-source collection were used on each side; production changed lines: none.', '',
  '### Product follow-up (source out of lane)', '',
  summary.follow_ups[0].finding, '',
  `Methods: ${summary.follow_ups[0].methods.join(', ')}. Source lines: ${summary.follow_ups[0].lines.join(', ')}. Additive scratch refusal expectations: ${summary.follow_ups[0].result}; failing line: ${summary.follow_ups[0].failing_line}.`, '',
  '### Unrun / continuation boundary', '', ...summary.unrun.map((entry) => `- ${entry}`), '',
  `Next file: ${remaining[0].file}. files_left in the JSON companion is the full ordered continuation list.`, '',
  '## LESSONS', '',
  'Anomaly | Instance fix | Tool cause | Class check | Proof',
  '--- | --- | --- | --- | ---',
  'Whole-source inventory exceeded terminal capture | Added budget-checked per-rank review; refused full JSON stdout and wrote the declaration ledger to evidence | audit probe --json originally included complete bodies | Oversized diagnostics fail before output; parser rejects count drift and ambiguous title matches; final report reconciles all inventories/dispositions | DECLARATIONS_SELFTEST positive/oversized negative controls and report reconciliation',
  'A shape labelled user empty had an actor | Added the actual empty-object user without deleting the actor-present row | lab.controller.spec.ts tenantlessRequests fixture | Every route asserts ForbiddenException plus no service; scratch wrong-return createEquipment must fail the restored row | RESTORED_ROW_MUTATION and thirteen restored passing rows',
  'Five stats handlers omitted from refusal matrix | Restored all ten old calls with observable characterizations; recorded source follow-up | attendance.controller.spec.ts identityRoutes exclusion and attendance-stats.controller.ts direct sub reads | Added scratch unauthorized-refusal expectations for all four empty-user delegations; each must fail | ATTENDANCE_FOLLOW_UP: four named assertion failures',
  'Manual new type-union layout failed Prettier | Applied exact formatter diff to that type only | Local union formatting, not a product or lint suppression | Package lint and formatter check; emitted-JavaScript equality preserves the passing run | SPEC_FORMAT / BACKEND_LINT / POSTRUN_FORMAT_EQUIVALENT', '');
writeFileSync(`${prefix}20261221.md`, md.join('\n'));
console.log(`GATE11 PARTIAL files_done=${reviewedCount} files_left=${remaining.length} gone_reviewed=${reviewedGone} folded=${tally.folded} renamed=${tally.renamed} deleted_with_reason=${tally.deleted_with_reason} deleted_without_reason_at_head=${tally.deleted_without_reason} restored=${restored.length} remaining_unexplained_reviewed=0 detector_count_after=${summary.detector_count_after} folded_sample=20/20`);
console.log(`GATE11 NEXT_FILE ${remaining[0].file}`);
console.log('GATE11 FOLLOW_UP_PRODUCT backend/src/attendance/attendance-stats.controller.ts:61,84,100,143 empty-user actor refusals fail in four scratch cases; production source unchanged');
console.log(`GATE11 LEDGER_JSON ${prefix}20261221.json`);
console.log(`GATE11 LEDGER_MD ${prefix}20261221.md`);
