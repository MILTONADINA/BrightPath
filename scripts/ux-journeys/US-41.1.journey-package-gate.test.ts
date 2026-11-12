/**
 * US-41.1 "An incomplete journey package cannot authorize UI implementation"
 * (AC BP-UX-JOURNEY-PACKAGE-AC-001).
 *
 * Independent test: submit a package with the offline state missing; the
 * journey-package check refuses with the missing state named (exit 1) and the
 * dependent UI task stays blocked. A complete package passes (exit 0).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateJourneyPackage } from '../../backend/src/common/ux-journeys/journey-package.policy';
import { main } from './check-journey-packages';
import { runJourneyPackageCheck } from './journey-package-check.lib';
import { completePackage, fixtureRepo } from './journey-package-check.fixtures';

test('a package without the offline state is refused and names it', () => {
  const pkg = completePackage();
  pkg.wireframes = pkg.wireframes!.filter((w) => w.family !== 'offline');
  const root = fixtureRepo({ packages: { 'attendance.json': pkg } });

  const result = runJourneyPackageCheck({ root });
  assert.deepEqual(
    result.findings.map((f) => [f.kind, f.subject, f.ref]),
    [['package_incomplete', 'J-ATTENDANCE-MARK', 'state_family.offline']],
  );
  assert.equal(main(['--root', root]), 1);
  assert.equal(evaluateJourneyPackage(pkg).dependentUiTask, 'blocked');
});

test('a generated wireframe alone is rejected as evidence', () => {
  const pkg = completePackage();
  pkg.wireframes = [
    {
      stateId: 'normal',
      family: 'normal',
      evidence: { id: 'GEN-1', kind: 'generated_wireframe' },
    },
  ];
  const root = fixtureRepo({ packages: { 'attendance.json': pkg } });
  const kinds = runJourneyPackageCheck({ root }).findings.map((f) => f.kind);
  assert.ok(kinds.includes('wireframe_only'));
  assert.equal(main(['--root', root]), 1);
});

test('a complete package passes and unblocks the dependent UI task', () => {
  const pkg = completePackage();
  const root = fixtureRepo({ packages: { 'attendance.json': pkg } });
  assert.deepEqual(runJourneyPackageCheck({ root }).findings, []);
  assert.equal(main(['--root', root]), 0);
  assert.equal(evaluateJourneyPackage(pkg).dependentUiTask, 'unblocked');
});

test('a required journey with no package fails closed', () => {
  const root = fixtureRepo({});
  assert.equal(main(['--root', root, '--require-journey', 'J-X']), 1);
});

test('an unindexed package file is named, never silently skipped', () => {
  const root = fixtureRepo({
    files: {
      'docs/ux/journey-packages/stray.json': JSON.stringify(completePackage()),
    },
  });
  assert.deepEqual(
    runJourneyPackageCheck({ root }).findings.map((f) => f.kind),
    ['unindexed_record'],
  );
});

test('the committed empty index passes with zero records', () => {
  const result = runJourneyPackageCheck({ root: fixtureRepo({}) });
  assert.equal(result.packagesChecked, 0);
  assert.deepEqual(result.findings, []);
});
