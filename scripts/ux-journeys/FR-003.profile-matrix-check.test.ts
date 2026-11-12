/**
 * FR-003 (BP-PROFILE-AC-MATRIX-001; AC BP-PROFILE-AC-MATRIX-AC-001): every
 * global and journey criterion has one APPLIES / EVIDENCED / N/A cell; a
 * missing cell, a stale cell or a blanket N/A blocks acceptance and is named.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  checkProfileMatrix,
  runJourneyPackageCheck,
} from './journey-package-check.lib';
import { completeMatrix, fixtureRepo } from './journey-package-check.fixtures';

const FILE = 'docs/ux/profile-matrices/first-school.json';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

test('a complete matrix has no findings', () => {
  assert.deepEqual(checkProfileMatrix('/nonexistent', FILE, completeMatrix()), []);
});

test('a missing global cell is named', () => {
  const matrix = completeMatrix();
  matrix.cells = matrix.cells.filter((c) => c.criterionId !== 'BP-GLOBAL-AC-007');
  assert.deepEqual(checkProfileMatrix('/nonexistent', FILE, matrix), [
    {
      kind: 'missing_cell',
      file: FILE,
      subject: 'FIRST_SCHOOL_PORTAL_V1',
      ref: 'BP-GLOBAL-AC-007',
    },
  ]);
});

for (const reason of [undefined, 'N/A', 'tbd', 'feature disabled']) {
  test(`N/A with reason ${String(reason)} is a blanket N/A`, () => {
    const matrix = completeMatrix();
    matrix.cells[0] = {
      criterionId: matrix.cells[0].criterionId,
      applicability: 'N/A',
      reason,
      evidenceRef: 'EVID-x',
      approver: 'release-owner',
    };
    const findings = checkProfileMatrix('/nonexistent', FILE, matrix);
    assert.deepEqual(
      findings.map((f) => [f.kind, f.ref]),
      [['blanket_na', 'BP-GLOBAL-AC-001']],
    );
  });
}

test('N/A without an approver is a blanket N/A; with reason + approver passes', () => {
  const matrix = completeMatrix();
  matrix.cells[1] = {
    criterionId: 'BP-GLOBAL-AC-002',
    applicability: 'N/A',
    reason: 'No payment provider is enabled in this profile',
    evidenceRef: 'EVID-profile-providers',
  };
  assert.equal(
    checkProfileMatrix('/nonexistent', FILE, matrix)[0]?.kind,
    'blanket_na',
  );
  matrix.cells[1].approver = 'release-owner';
  assert.deepEqual(checkProfileMatrix('/nonexistent', FILE, matrix), []);
});

test('a repo: evidence file whose digest changed is a stale cell', () => {
  const evidence = 'docs/evidence/global-003.txt';
  const matrix = completeMatrix();
  matrix.cells[2] = {
    criterionId: 'BP-GLOBAL-AC-003',
    applicability: 'EVIDENCED',
    evidenceRef: `repo:${evidence}`,
    evidenceDigest: sha('old contents'),
    // A record cannot vouch for its own freshness: ignored by the check.
  };
  matrix.currentDigests = { 'BP-GLOBAL-AC-003': sha('old contents') };
  const root = fixtureRepo({
    matrices: { 'first-school.json': matrix },
    files: { [evidence]: 'new contents' },
  });
  const result = runJourneyPackageCheck({ root });
  assert.deepEqual(
    result.findings.map((f) => [f.kind, f.ref]),
    [['stale_cell', 'BP-GLOBAL-AC-003']],
  );

  matrix.cells[2].evidenceDigest = sha('new contents');
  const fresh = fixtureRepo({
    matrices: { 'first-school.json': matrix },
    files: { [evidence]: 'new contents' },
  });
  assert.deepEqual(runJourneyPackageCheck({ root: fresh }).findings, []);
});

test('a repo: evidence file that does not exist is named', () => {
  const matrix = completeMatrix();
  matrix.cells[3].evidenceRef = 'repo:docs/evidence/absent.txt';
  const root = fixtureRepo({ matrices: { 'first-school.json': matrix } });
  const kinds = runJourneyPackageCheck({ root }).findings.map((f) => f.kind);
  assert.ok(kinds.includes('missing_evidence_file'));
});

test('EVIDENCED without an evidence reference is named', () => {
  const matrix = completeMatrix();
  delete matrix.cells[4].evidenceRef;
  assert.deepEqual(
    checkProfileMatrix('/nonexistent', FILE, matrix).map((f) => [f.kind, f.ref]),
    [['missing_evidence', 'BP-GLOBAL-AC-005']],
  );
});
