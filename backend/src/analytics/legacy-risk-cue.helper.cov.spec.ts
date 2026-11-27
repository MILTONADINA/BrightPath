import { InternalServerErrorException } from '@nestjs/common';
import { evaluateEngagementUse } from './lms-analytics-policy-guard.helper';
import {
  legacyReasonCode,
  toReviewRequiredCueRow,
  toReviewRequiredScoreCue,
} from './legacy-risk-cue.helper';

jest.mock('./lms-analytics-policy-guard.helper', () => ({
  evaluateEngagementUse: jest.fn(() => ({ allowed: true })),
}));

const use = evaluateEngagementUse as jest.Mock;

describe('legacy risk cue edges', () => {
  beforeEach(() => use.mockReturnValue({ allowed: true }));

  it('maps unknown reasons and fills a cue when the row has none', () => {
    expect(legacyReasonCode('attendance drop')).toBe('LOW_ATTENDANCE_SIGNAL');
    expect(legacyReasonCode('mystery')).toBe('LEGACY_SIGNAL');
    const row = toReviewRequiredCueRow({
      id: 's1',
      name: 'Ada',
      admissionNumber: 'A1',
      class: '1',
      reasons: [],
    });
    expect(row.cue.reasonCodes).toEqual(['LEGACY_SIGNAL']);
    expect(row.cue.sources).toEqual(['legacy_rule']);
    expect(row).not.toHaveProperty('totalCues');
  });

  it('keeps a null cue when there are no factors and omits an absent name', () => {
    expect(
      toReviewRequiredScoreCue({
        student_id: 's1',
        risk_score: 1,
        risk_level: 'x',
        factors: [],
        calculated_at: '2026-01-01',
      }),
    ).toEqual({ student_id: 's1', cue: null, calculated_at: '2026-01-01' });
  });

  it('refuses an engagement use the policy does not allow', () => {
    use.mockReturnValue({ allowed: false, code: 'ENGAGEMENT.USE.REFUSED' });
    expect(() =>
      toReviewRequiredCueRow({
        id: 's1',
        name: 'Ada',
        admissionNumber: 'A1',
        class: '1',
        reasons: ['grades'],
      }),
    ).toThrow(InternalServerErrorException);
  });
});
