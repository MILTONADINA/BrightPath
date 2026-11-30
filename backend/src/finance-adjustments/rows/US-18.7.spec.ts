import { assertReviewerNotConflicted } from '../aid-reviewer-conflict.helper';
import { FINANCE_ADJUSTMENTS_OPERATIONS } from '../finance-adjustments.catalogue';
import { applicationRow, CONFLICTED, THIRD } from './aid-fixtures';
import { PREPARER } from './row-fixtures';

describe('US-18.7 aid as separate policy, application, decision, award and appeal states', () => {
  it('each aid state is its own catalogue operation, all disabled', () => {
    const aid = FINANCE_ADJUSTMENTS_OPERATIONS.filter((o) =>
      o.id.startsWith('aid.'),
    );
    expect(aid.map((o) => o.id)).toEqual([
      'aid.policy.publish',
      'aid.application.submit',
      'aid.decision.record',
      'aid.credit.apply',
      'aid.award.sponsor_link',
      'aid.award.sponsor_link_revoke',
      'aid.credit.sponsor_read',
      'aid.appeal.submit',
      'aid.appeal.decide',
    ]);
    expect(aid.every((o) => o.release === 'DISABLED')).toBe(true);
  });

  it('conflicted reviewers and the applicant are excluded', () => {
    expect(() =>
      assertReviewerNotConflicted(CONFLICTED, applicationRow()),
    ).toThrow();
    expect(() =>
      assertReviewerNotConflicted(PREPARER, applicationRow()),
    ).toThrow();
    expect(() =>
      assertReviewerNotConflicted(THIRD, applicationRow()),
    ).not.toThrow();
  });
});
