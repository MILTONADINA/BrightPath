/**
 * FR-001 (BP-UX-JOURNEY-PACKAGE-001; AC BP-UX-JOURNEY-PACKAGE-AC-001): a
 * package missing actor context, wireframes, a degraded/error/indeterminate
 * state or a measurable criterion is refused, and every missing element is
 * named by the repository check.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkJourneyPackage } from './journey-package-check.lib';
import { completePackage } from './journey-package-check.fixtures';

const FILE = 'docs/ux/journey-packages/attendance.json';

function refs(pkg: ReturnType<typeof completePackage>): string[] {
  return checkJourneyPackage(FILE, pkg)
    .filter((f) => f.kind === 'package_incomplete')
    .map((f) => f.ref as string);
}

test('a complete package has no findings', () => {
  assert.deepEqual(checkJourneyPackage(FILE, completePackage()), []);
});

test('missing actor context is named element by element', () => {
  const pkg = completePackage();
  delete pkg.actorContext;
  assert.deepEqual(refs(pkg), [
    'actor_context.actor',
    'actor_context.evidence',
    'actor_context.profile',
  ]);
});

test('missing wireframes name every state family and named state', () => {
  const pkg = completePackage();
  pkg.wireframes = [];
  const missing = refs(pkg);
  for (const ref of [
    'wireframes',
    'state_family.normal',
    'state_family.adverse',
    'state_family.offline',
    'state_family.provider',
    'state_family.recovery',
    'state.degraded',
    'state.error',
    'state.indeterminate',
  ]) {
    assert.ok(missing.includes(ref), `expected ${ref} in ${missing}`);
  }
});

for (const state of ['degraded', 'error', 'indeterminate']) {
  test(`a missing ${state} state is named`, () => {
    const pkg = completePackage();
    pkg.wireframes = pkg.wireframes!.filter((w) => w.stateId !== state);
    assert.ok(refs(pkg).includes(`state.${state}`));
  });
}

test('an unmeasurable criterion does not count', () => {
  const pkg = completePackage();
  pkg.criteria = [
    { id: 'C-1', kind: 'success', metric: 'completion' },
    { id: 'C-2', kind: 'recovery', target: '>=99%' },
  ];
  assert.deepEqual(refs(pkg), ['criterion.recovery', 'criterion.success']);
});

test('missing reviews and production/support evidence are named', () => {
  const pkg = completePackage();
  delete pkg.wireflowRef;
  delete pkg.accessibilityReviewRef;
  delete pkg.localisationReviewRef;
  delete pkg.productionSupportEvidenceRef;
  assert.deepEqual(refs(pkg), [
    'evidence.production_support',
    'review.accessibility',
    'review.localisation',
    'wireflow',
  ]);
});
