import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  APPROVAL_LOCKED_STATUSES,
  assertAssessmentStatusEdge,
} from './assessment-status-graph';

const check =
  (current: string | null, target: string, privileged: boolean) => () =>
    assertAssessmentStatusEdge({ current, target, privileged });

describe('assessment status graph (INV-AUTHZ-023)', () => {
  it.each([
    ['draft', 'published'],
    ['published', 'draft'],
    ['draft', 'submitted'],
    ['submitted', 'draft'],
    ['published', 'verified'],
    ['verified', 'released'],
    ['verified', 'draft'],
    ['verified', 'published'],
  ])('allows %s -> %s for a privileged caller', (current, target) => {
    expect(check(current, target, true)).not.toThrow();
  });

  it('treats a null status as draft', () => {
    expect(check(null, 'published', false)).not.toThrow();
    expect(check(null, 'released', true)).toThrow(BadRequestException);
  });

  it.each([
    ['draft', 'verified'],
    ['draft', 'released'],
    ['submitted', 'verified'],
    ['submitted', 'released'],
    ['published', 'released'],
    ['released', 'draft'],
    ['released', 'published'],
    ['released', 'verified'],
  ])('rejects the non-edge %s -> %s', (current, target) => {
    expect(check(current, target, true)).toThrow(BadRequestException);
  });

  it('treats a same-state write as no transition', () => {
    expect(check('released', 'released', false)).not.toThrow();
    expect(check('verified', 'verified', false)).not.toThrow();
  });

  it.each([
    ['published', 'verified'],
    ['published', 'released'],
    ['verified', 'released'],
  ])(
    'a plain teacher may not move %s -> %s (verify/release gate)',
    (current, target) => {
      expect(check(current, target, false)).toThrow(ForbiddenException);
    },
  );

  it('a plain teacher may not move a verified assessment back to draft or published', () => {
    expect(check('verified', 'draft', false)).toThrow(ForbiddenException);
    expect(check('verified', 'published', false)).toThrow(ForbiddenException);
  });

  it('a plain teacher may still move draft <-> published and submitted', () => {
    expect(check('published', 'draft', false)).not.toThrow();
    expect(check('draft', 'submitted', false)).not.toThrow();
  });

  it('lists verified and released as the delete-locked approval states', () => {
    expect([...APPROVAL_LOCKED_STATUSES].sort()).toEqual([
      'released',
      'verified',
    ]);
  });
});
