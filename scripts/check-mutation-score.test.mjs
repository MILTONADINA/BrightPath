// Hostile fixtures for the row A5 mutation-score gate (INV-VERIFY-070, gate [94]).
// The comparison and integrity logic runs here with no Stryker process.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 score disk fixture rejects a dropped score and restores', (t) => {
  const baseline = { 'src/a.ts': counts(8, 2) };
  fixtureRestoreProof(t, 'mutation-score', { 'src/a.ts': counts(7, 3) }, baseline,
    (current) => compareScores(current, baseline));
});
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  allowlistSha256,
  band,
  buildBaseline,
  compareScores,
  recordBaseline,
  scorePercent,
  selectFiles,
  summarizeReport,
  verifyIntegrity,
} from './check-mutation-score.mjs';

const FILES = ['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts', 'src/e.ts'];
const counts = (killed, survived, noCoverage = 0, timeout = 0) => {
  const c = { killed, timeout, survived, noCoverage };
  return { ...c, score: scorePercent(c) };
};
const baselineFor = (files = FILES, score = counts(8, 2)) => ({
  allowlist: files,
  allowlistSha256: allowlistSha256(files),
  files: Object.fromEntries(files.map((f) => [f, score])),
});
const mutants = (statuses) =>
  statuses.map((status, i) => ({ id: String(i), status, mutatorName: 'M', location: { start: { line: i + 1 } } }));
const reportOf = (perFile) => ({
  files: Object.fromEntries(Object.entries(perFile).map(([f, s]) => [f, { mutants: mutants(s) }])),
});
const present = () => true;
const SPECS = Object.fromEntries(FILES.map((f) => [f, [f.replace('.ts', '.spec.ts')]]));
const allowlistOf = (files = FILES, specs = SPECS) => ({ files, specs });

test('good input: intact allowlist and baseline have no problem', () => {
  assert.deepEqual(verifyIntegrity({ allowlist: allowlistOf(), baseline: baselineFor(), exists: present }), []);
});

test('good input: a report scores every file and lists the survivors', () => {
  const r = summarizeReport(reportOf({ 'src/a.ts': ['Killed', 'Killed', 'Survived', 'Timeout', 'CompileError', 'NoCoverage'] }), ['src/a.ts']);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.files['src/a.ts'], { killed: 2, timeout: 1, survived: 1, noCoverage: 1, score: 60 });
  assert.deepEqual(r.survivors.map((s) => `${s.line}:${s.status}`), ['3:Survived', '6:NoCoverage']);
});

test('good input: an equal or higher score is not a drop', () => {
  assert.deepEqual(compareScores({ 'src/a.ts': counts(8, 2) }, { 'src/a.ts': counts(8, 2) }), []);
  assert.deepEqual(compareScores({ 'src/a.ts': counts(9, 1) }, { 'src/a.ts': counts(8, 2) }), []);
});

test('good input: a bigger file with the same ratio is not a drop', () => {
  assert.deepEqual(compareScores({ 'src/a.ts': counts(16, 4) }, { 'src/a.ts': counts(8, 2) }), []);
});

test('good input: only allowlisted changed files are selected, backend/ prefix stripped', () => {
  assert.deepEqual(selectFiles(FILES, ['backend/src/b.ts', 'backend/src/other.ts', 'docs/x.md']), ['src/b.ts']);
  assert.deepEqual(selectFiles(FILES, ['docs/x.md']), []);
});

test('good input: bands follow Stryker high 80 / low 60', () => {
  assert.deepEqual([band(80), band(79.99), band(60), band(59.99)], ['high', 'mid', 'mid', 'low']);
});

test('fails: a score that drops, even by one mutant', () => {
  const p = compareScores({ 'src/a.ts': counts(7, 3) }, { 'src/a.ts': counts(8, 2) });
  assert.equal(p.length, 1);
  assert.match(p[0], /src\/a\.ts: score dropped to 70% from baseline 80%/);
});

test('fails: a drop hidden by rounding (99.996% vs 100%) is still a drop', () => {
  const big = { killed: 29999, timeout: 0, survived: 1, noCoverage: 0, score: 100 };
  const base = { killed: 5, timeout: 0, survived: 0, noCoverage: 0, score: 100 };
  assert.equal(compareScores({ f: big }, { f: base }).length, 1);
});

test('fails: a timeout counts as detected, a no-coverage mutant as undetected', () => {
  assert.deepEqual(compareScores({ f: counts(6, 2, 0, 2) }, { f: counts(8, 2) }), []);
  assert.equal(compareScores({ f: counts(8, 0, 2) }, { f: counts(9, 1) }).length, 1);
});

test('fails: an empty allowlist', () => {
  assert.match(verifyIntegrity({ allowlist: allowlistOf([]), baseline: baselineFor(), exists: present })[0], /floor is 5/);
});

test('fails: a missing or non-array allowlist', () => {
  assert.match(verifyIntegrity({ allowlist: {}, baseline: baselineFor(), exists: present })[0], /allowlist has no files/);
  assert.match(verifyIntegrity({ allowlist: null, baseline: baselineFor(), exists: present })[0], /allowlist has no files/);
});

test('fails: an allowlisted file that no longer exists', () => {
  const p = verifyIntegrity({ allowlist: allowlistOf(), baseline: baselineFor(), exists: (f) => f !== 'src/c.ts' });
  assert.deepEqual(p, ['src/c.ts: allowlisted file no longer exists']);
});

test('fails: a duplicate allowlist entry', () => {
  const files = [...FILES, 'src/a.ts'];
  assert.ok(verifyIntegrity({ allowlist: allowlistOf(files), baseline: baselineFor(FILES), exists: present }).includes('allowlist has duplicate entries'));
});

test('fails: an allowlisted file with no spec, an empty spec list, or a spec that no longer exists', () => {
  const none = { ...SPECS };
  delete none['src/a.ts'];
  const problems = (specs, exists = present) => verifyIntegrity({ allowlist: allowlistOf(FILES, specs), baseline: baselineFor(), exists });
  assert.deepEqual(problems(none), ['src/a.ts: allowlist names no spec for it']);
  assert.deepEqual(problems({ ...SPECS, 'src/b.ts': [] }), ['src/b.ts: allowlist names no spec for it']);
  assert.deepEqual(problems(SPECS, (f) => f !== 'src/c.spec.ts'), ['src/c.ts: spec src/c.spec.ts no longer exists']);
});

test('fails: a missing baseline, except while recording the first one', () => {
  assert.match(verifyIntegrity({ allowlist: allowlistOf(), baseline: null, exists: present })[0], /baseline is missing/);
  assert.deepEqual(verifyIntegrity({ allowlist: allowlistOf(), baseline: null, exists: present, recording: true }), []);
});

test('fails: a malformed baseline', () => {
  const p = verifyIntegrity({ allowlist: allowlistOf(), baseline: { files: {} }, exists: present });
  assert.match(p[0], /baseline is malformed/);
});

test('fails: an allowlist entry removed (the allowlist may only grow)', () => {
  const p = verifyIntegrity({ allowlist: allowlistOf(FILES.slice(0, 4).concat('src/f.ts')), baseline: baselineFor(), exists: present });
  assert.ok(p.some((m) => m === 'src/e.ts: removed from the allowlist (it may only grow)'));
});

test('fails: a hand-edited baseline (hash no longer matches its allowlist)', () => {
  const edited = { ...baselineFor(), allowlist: FILES.slice(0, 4).concat('src/z.ts') };
  const p = verifyIntegrity({ allowlist: allowlistOf(FILES.concat('src/z.ts'), { ...SPECS, 'src/z.ts': ['src/z.spec.ts'] }), baseline: edited, exists: present });
  assert.ok(p.some((m) => /allowlistSha256 does not match/.test(m)));
});

test('fails: an allowlisted file with no baseline score, and a baselined path with none', () => {
  const grown = verifyIntegrity({ allowlist: allowlistOf(FILES.concat('src/f.ts'), { ...SPECS, 'src/f.ts': ['src/f.spec.ts'] }), baseline: baselineFor(), exists: present });
  assert.ok(grown.some((m) => /src\/f\.ts: allowlisted but not baselined/.test(m)));
  const noScore = baselineFor();
  delete noScore.files['src/a.ts'];
  const p = verifyIntegrity({ allowlist: allowlistOf(), baseline: noScore, exists: present });
  assert.ok(p.some((m) => m === 'src/a.ts: baselined but has no baseline score'));
});

test('fails: a missing report, a report with no files, an empty files object', () => {
  for (const report of [undefined, null, {}, { files: 'x' }, { files: {} }]) {
    assert.ok(summarizeReport(report, ['src/a.ts']).problems.length > 0, JSON.stringify(report));
  }
});

test('fails: a mutated file with no report entry', () => {
  const r = summarizeReport(reportOf({ 'src/a.ts': ['Killed'] }), ['src/a.ts', 'src/b.ts']);
  assert.deepEqual(r.problems, ['src/b.ts: no report entry (the file was not mutated)']);
  assert.equal(r.files['src/b.ts'], undefined);
});

test('fails: a file whose mutants are all uncountable (compile errors) has no score', () => {
  const r = summarizeReport(reportOf({ 'src/a.ts': ['CompileError', 'Ignored'] }), ['src/a.ts']);
  assert.match(r.problems[0], /no scoreable mutant/);
  assert.deepEqual(summarizeReport(reportOf({ 'src/a.ts': [] }), ['src/a.ts']).problems.length, 1);
});

test('fails: a mutant still Pending', () => {
  const r = summarizeReport(reportOf({ 'src/a.ts': ['Killed', 'Pending'] }), ['src/a.ts']);
  assert.match(r.problems[0], /still Pending/);
});

test('fails: an empty set of expected files yields nothing to compare, never a pass by itself', () => {
  assert.deepEqual(selectFiles([], ['backend/src/a.ts']), []);
  assert.deepEqual(summarizeReport(reportOf({ 'src/a.ts': ['Killed'] }), []).files, {});
});

test('record: the baseline keeps earlier entries, only grows its allowlist and re-hashes it', () => {
  const previous = baselineFor();
  const next = buildBaseline({ allowlist: FILES.concat('src/f.ts'), files: { 'src/f.ts': counts(3, 1) }, previous });
  assert.deepEqual(next.allowlist, FILES.concat('src/f.ts'));
  assert.equal(next.allowlistSha256, allowlistSha256(next.allowlist));
  assert.deepEqual(next.files['src/a.ts'], previous.files['src/a.ts']);
  assert.deepEqual(next.files['src/f.ts'], counts(3, 1));
  const first = buildBaseline({ allowlist: FILES, files: Object.fromEntries(FILES.map((f) => [f, counts(1, 1)])), previous: null });
  assert.equal(first.allowlist.length, 5);
});

function recordFixture(files = FILES, score = counts(8, 2)) {
  const root = mkdtempSync(join(tmpdir(), 'bp-mutation-record-'));
  const baselinePath = join(root, 'baseline.json');
  const original = `${JSON.stringify(baselineFor(files, score), null, 2)}\n`;
  writeFileSync(baselinePath, original);
  return { root, baselinePath, original };
}
const scoresOf = (score) => Object.fromEntries(FILES.map((f) => [f, score]));

test('record: a rise is written through the shared guard and the file keeps its allowlist hash', () => {
  const { root, baselinePath } = recordFixture();
  try {
    const result = recordBaseline({ baselinePath, allowlistFiles: FILES, files: scoresOf(counts(9, 1)) });
    assert.equal(result.changed, true);
    const written = JSON.parse(readFileSync(baselinePath, 'utf8'));
    assert.deepEqual(written.files['src/a.ts'], counts(9, 1));
    assert.equal(written.allowlistSha256, allowlistSha256(FILES));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('record: a drop of one mutant in one file is refused and the reviewed bytes stay', () => {
  const { root, baselinePath, original } = recordFixture();
  try {
    const files = { ...scoresOf(counts(8, 2)), 'src/c.ts': counts(7, 3) };
    assert.throws(() => recordBaseline({ baselinePath, allowlistFiles: FILES, files }), /refusing baseline growth/);
    assert.equal(readFileSync(baselinePath, 'utf8'), original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('record: one file rising cannot pay for another falling', () => {
  const { root, baselinePath, original } = recordFixture();
  try {
    const files = { ...scoresOf(counts(9, 1)), 'src/b.ts': counts(7, 3) };
    assert.throws(() => recordBaseline({ baselinePath, allowlistFiles: FILES, files }), /src\/b\.ts fell/);
    assert.equal(readFileSync(baselinePath, 'utf8'), original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('record: an equal measurement is a byte-for-byte no-op', () => {
  const { root, baselinePath, original } = recordFixture();
  try {
    const result = recordBaseline({ baselinePath, allowlistFiles: FILES, files: scoresOf(counts(8, 2)) });
    assert.equal(result.changed, false);
    assert.equal(readFileSync(baselinePath, 'utf8'), original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('record: a missing or malformed baseline is never seeded by record mode', () => {
  const { root, baselinePath } = recordFixture();
  try {
    writeFileSync(baselinePath, '{"files":{}}\n');
    assert.throws(() => recordBaseline({ baselinePath, allowlistFiles: FILES, files: scoresOf(counts(9, 1)) }), /malformed/);
    rmSync(baselinePath);
    assert.throws(
      () => recordBaseline({ baselinePath, allowlistFiles: FILES, files: scoresOf(counts(9, 1)) }),
      /existing reviewed baseline/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
