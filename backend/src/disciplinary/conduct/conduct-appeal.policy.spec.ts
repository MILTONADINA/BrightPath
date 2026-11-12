import {
  assertAppealChannelAvailable,
  assertAppealTimely,
  assertReviewerEligible,
  projectAfterAppeal,
} from './conduct-appeal.policy';
import { ConductGateError } from './conduct-errors';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

const reviewerOk = {
  id: 'rev-1',
  conflictChecked: true,
  conflicted: false,
  current: true,
  decidedFirstInstance: false,
  participatedInCase: false,
};

/**
 * FR-013 / US-60.6 — a timely appeal is decided by an unconflicted current
 * reviewer; an overturn corrects the learner projection while keeping history.
 */
describe('FR-013 appeal window, reviewer independence and restoration', () => {
  const decidedAt = '2026-11-01T00:00:00Z';

  it('accepts an appeal filed inside the policy window', () => {
    expect(() =>
      assertAppealTimely({
        findingDecidedAt: decidedAt,
        appealFiledAt: '2026-11-10T00:00:00Z',
        windowDays: 14,
      }),
    ).not.toThrow();
  });

  it('refuses an appeal filed after the window without a recorded exception', () => {
    expect(
      codeOf(() =>
        assertAppealTimely({
          findingDecidedAt: decidedAt,
          appealFiledAt: '2026-12-01T00:00:00Z',
          windowDays: 14,
        }),
      ),
    ).toBe('APPEAL_OUT_OF_WINDOW');
  });

  it('accepts a late appeal only under a recorded deadline exception', () => {
    expect(() =>
      assertAppealTimely({
        findingDecidedAt: decidedAt,
        appealFiledAt: '2026-12-01T00:00:00Z',
        windowDays: 14,
        deadlineExceptionId: 'dx-1',
      }),
    ).not.toThrow();
  });

  it.each([
    ['conflicted', { conflicted: true }],
    ['stale', { current: false }],
    ['first-instance decider', { decidedFirstInstance: true }],
    ['case participant', { participatedInCase: true }],
  ])('denies a %s reviewer', (_label, override) => {
    expect(
      codeOf(() => assertReviewerEligible({ ...reviewerOk, ...override })),
    ).toBe('REVIEWER_CONFLICT');
  });

  it('FR-009 / FR-013 CONFLICT_UNDECLARED: a reviewer with no recorded conflict check is refused, not treated as unconflicted', () => {
    expect(
      codeOf(() =>
        assertReviewerEligible({ ...reviewerOk, conflictChecked: false }),
      ),
    ).toBe('CONFLICT_UNDECLARED');
  });

  it('allows an unconflicted, current, independent reviewer', () => {
    expect(() => assertReviewerEligible(reviewerOk)).not.toThrow();
  });

  it('denies an unavailable channel unless an exception is approved', () => {
    expect(
      codeOf(() => assertAppealChannelAvailable({ channelAvailable: false })),
    ).toBe('CHANNEL_UNAVAILABLE');
    expect(() =>
      assertAppealChannelAvailable({
        channelAvailable: false,
        accessibilityOrOutageExceptionId: 'acc-1',
      }),
    ).not.toThrow();
  });

  it('projects the correction and keeps the original decision in history', () => {
    const projection = projectAfterAppeal('f-1', 'substantiated', {
      id: 'ap-1',
      findingId: 'f-1',
      outcome: 'overturned',
      reasons: 'New evidence shows the event did not occur as recorded.',
      decidedAt: '2026-11-12T00:00:00Z',
      reviewerId: 'rev-1',
    });

    expect(projection).toEqual({
      findingStatus: 'overturned',
      correctedByAppealId: 'ap-1',
      historyDecisionIds: ['f-1', 'ap-1'],
    });
  });

  it('keeps the substantiated status when the appeal is upheld', () => {
    expect(projectAfterAppeal('f-1', 'substantiated', null).findingStatus).toBe(
      'substantiated',
    );
  });
});
