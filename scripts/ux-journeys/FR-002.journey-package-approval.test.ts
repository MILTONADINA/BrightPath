/**
 * FR-002 (BP-UX-JOURNEY-PACKAGE-001): a generated wireframe or a prototype is
 * not a package, and UX/engineering (or the author) never self-approve
 * product authority (BLUEPRINT.md 13.10).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkJourneyPackage,
  isWireframeOnly,
  selfApprovals,
} from './journey-package-check.lib';
import { completePackage } from './journey-package-check.fixtures';

const FILE = 'docs/ux/journey-packages/attendance.json';

test('a package of generated wireframes only is named wireframe_only', () => {
  const pkg = completePackage();
  pkg.wireframes = pkg.wireframes!.map((w) => ({
    ...w,
    evidence: { id: w.evidence.id, kind: 'generated_wireframe' as const },
  }));
  assert.equal(isWireframeOnly(pkg), true);
  const findings = checkJourneyPackage(FILE, pkg);
  assert.ok(findings.some((f) => f.kind === 'wireframe_only'));
  assert.ok(
    findings.some(
      (f) => f.kind === 'package_incomplete' && f.ref === 'wireframes',
    ),
  );
});

test('a prototype is never package evidence', () => {
  const pkg = completePackage();
  pkg.wireframes = pkg.wireframes!.map((w) => ({
    ...w,
    evidence: { id: w.evidence.id, kind: 'prototype' as const },
  }));
  assert.ok(
    checkJourneyPackage(FILE, pkg).some((f) => f.kind === 'wireframe_only'),
  );
});

test('a UX or engineering approval is self-approval and does not count', () => {
  const pkg = completePackage();
  pkg.approvals = [
    { role: 'ux', approverId: 'ux-lead' },
    { role: 'engineering', approverId: 'eng-lead' },
    { role: 'privacy', approverId: 'dpo-1' },
  ];
  assert.deepEqual(selfApprovals(pkg), ['ux:ux-lead', 'engineering:eng-lead']);
  const findings = checkJourneyPackage(FILE, pkg);
  assert.equal(findings.filter((f) => f.kind === 'self_approved').length, 2);
  assert.ok(
    findings.some(
      (f) =>
        f.kind === 'package_incomplete' && f.ref === 'approval.product_owner',
    ),
  );
});

test('the author approving as product owner is self-approval', () => {
  const pkg = completePackage();
  pkg.approvals = [
    { role: 'product_owner', approverId: pkg.authorId },
    { role: 'privacy', approverId: 'dpo-1' },
  ];
  const findings = checkJourneyPackage(FILE, pkg);
  assert.ok(findings.some((f) => f.kind === 'self_approved'));
  assert.ok(
    findings.some(
      (f) =>
        f.kind === 'package_incomplete' && f.ref === 'approval.product_owner',
    ),
  );
});

test('every applicable owner role must approve', () => {
  const pkg = completePackage();
  pkg.applicableOwnerRoles = ['privacy', 'legal', 'security', 'accessibility'];
  const missing = checkJourneyPackage(FILE, pkg)
    .filter((f) => f.kind === 'package_incomplete')
    .map((f) => f.ref);
  assert.deepEqual(missing, [
    'approval.accessibility',
    'approval.legal',
    'approval.security',
  ]);
});
