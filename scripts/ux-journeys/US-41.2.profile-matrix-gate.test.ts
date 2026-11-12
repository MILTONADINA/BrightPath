/**
 * US-41.2 "Missing matrix cell or blanket N/A blocks acceptance"
 * (AC BP-PROFILE-AC-MATRIX-AC-001).
 *
 * Independent test: remove one cell from the FIRST_SCHOOL_PORTAL_V1 matrix;
 * the matrix check fails (exit 1) and names the missing global/journey cell.
 * Only the dependent profile claim is invalidated; a complete matrix passes.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateProfileMatrix } from '../../backend/src/common/ux-journeys/profile-matrix.policy';
import { main } from './check-journey-packages';
import { runJourneyPackageCheck } from './journey-package-check.lib';
import {
  completeMatrix,
  fixtureRepo,
  JOURNEY_CRITERIA,
} from './journey-package-check.fixtures';

const PROFILE = 'FIRST_SCHOOL_PORTAL_V1';

test('removing one journey cell fails and names that cell', () => {
  const matrix = completeMatrix();
  matrix.cells = matrix.cells.filter(
    (c) => c.criterionId !== JOURNEY_CRITERIA[0],
  );
  const root = fixtureRepo({ matrices: { 'first-school.json': matrix } });
  assert.deepEqual(
    runJourneyPackageCheck({ root }).findings.map((f) => [
      f.kind,
      f.subject,
      f.ref,
    ]),
    [['missing_cell', PROFILE, JOURNEY_CRITERIA[0]]],
  );
  assert.equal(main(['--root', root, '--require-profile', PROFILE]), 1);
});

test('an N/A without reason or approver is rejected', () => {
  const matrix = completeMatrix();
  matrix.cells[5] = {
    criterionId: 'BP-GLOBAL-AC-006',
    applicability: 'N/A',
    dependentClaims: ['claim:offline-boundary'],
  };
  const root = fixtureRepo({ matrices: { 'first-school.json': matrix } });
  assert.deepEqual(
    runJourneyPackageCheck({ root }).findings.map((f) => [f.kind, f.ref]),
    [['blanket_na', 'BP-GLOBAL-AC-006']],
  );
  // Only the dependent profile claim is invalidated; the proof is scheduled.
  const verdict = evaluateProfileMatrix(matrix);
  assert.deepEqual(verdict.invalidatedClaims, ['claim:offline-boundary']);
  assert.deepEqual(verdict.scheduledProofs, [`${PROFILE}:BP-GLOBAL-AC-006`]);
});

test('a named scenario with no retained evidence is named', () => {
  const matrix = completeMatrix();
  matrix.scenarios = matrix.scenarios.filter(
    (s) => s.scenario !== 'locale.scripts_rtl_names_phones_addresses',
  );
  const root = fixtureRepo({ matrices: { 'first-school.json': matrix } });
  assert.deepEqual(
    runJourneyPackageCheck({ root }).findings.map((f) => [f.kind, f.ref]),
    [
      [
        'missing_scenario_evidence',
        'locale.scripts_rtl_names_phones_addresses',
      ],
    ],
  );
});

test('a required profile with no matrix fails closed', () => {
  const root = fixtureRepo({});
  assert.equal(main(['--root', root, '--require-profile', PROFILE]), 1);
});

test('a complete matrix passes', () => {
  const root = fixtureRepo({ matrices: { 'first-school.json': completeMatrix() } });
  assert.deepEqual(runJourneyPackageCheck({ root }).findings, []);
  assert.equal(main(['--root', root, '--require-profile', PROFILE]), 0);
});
