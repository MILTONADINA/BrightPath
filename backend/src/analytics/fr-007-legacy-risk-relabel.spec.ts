import {
  relabelLegacyAtRisk,
  LEGACY_CUE_LIMITS,
  toReviewRequiredCueRow,
  toReviewRequiredScoreCue,
} from './legacy-risk-cue.helper';
import { findForbiddenFields } from './lms-analytics-recognition.helper';

/**
 * FR-007 (feature 63): the automatic at-risk output is relabelled as a
 * review-required cue; no automatic output is presented as an at-risk finding.
 */
describe('FR-007 legacy at-risk relabelled as review-required cues', () => {
  it('drops riskScore and riskLevel and yields only cue fields', () => {
    const legacy = {
      studentId: 'a0000000-0000-4000-8000-000000000001',
      riskScore: 80,
      riskLevel: 'high',
      reasons: ['Low academic performance', 'Poor attendance'],
    };
    const draft = relabelLegacyAtRisk(legacy);
    expect(Object.keys(draft).sort()).toEqual([
      'limits',
      'missingSources',
      'reasonCodes',
      'sources',
      'state',
    ]);
    expect(JSON.stringify(draft)).not.toMatch(
      /riskScore|riskLevel|at.?risk|80|high/i,
    );
    expect(findForbiddenFields(draft)).toEqual([]);
  });

  it('starts every relabelled item SUGGESTED, never CONFIRMED_BY_HUMAN', () => {
    expect(
      relabelLegacyAtRisk({
        studentId: 's',
        reasons: ['Low academic performance'],
      }).state,
    ).toBe('SUGGESTED');
    expect(relabelLegacyAtRisk({ studentId: 's', reasons: [] }).state).toBe(
      'SUGGESTED',
    );
  });

  it('maps each legacy reason to a reason code and its source, and states the limits', () => {
    const draft = relabelLegacyAtRisk({
      studentId: 's',
      reasons: ['Declining attendance', 'Below average grades'],
    });
    expect(draft.reasonCodes).toEqual([
      'LOW_ATTENDANCE_SIGNAL',
      'LOW_ACADEMIC_SIGNAL',
    ]);
    expect(draft.sources).toEqual(['attendance', 'grades']);
    expect(draft.limits).toBe(LEGACY_CUE_LIMITS);
  });

  it('never returns an empty cue: a row with no reasons still has a reason code and limits', () => {
    const draft = relabelLegacyAtRisk({ studentId: 's', reasons: [] });
    expect(draft.reasonCodes).toEqual(['LEGACY_SIGNAL']);
    expect(draft.limits.length).toBeGreaterThan(0);
  });

  it('FR-007 students-at-risk row projects to a SUGGESTED cue with no score, level or at-risk label', () => {
    const row = toReviewRequiredCueRow({
      id: 's1',
      name: 'Jane',
      admissionNumber: 'ADM9',
      class: 'Form 2',
      reasons: ['Low academic performance', 'Poor attendance'],
      totalAtRisk: 3,
      limit: 100,
    });
    expect(Object.keys(row).sort()).toEqual(
      [
        'admissionNumber',
        'class',
        'cue',
        'limit',
        'name',
        'studentId',
        'totalCues',
      ].sort(),
    );
    expect(row.cue.state).toBe('SUGGESTED');
    expect(row.totalCues).toBe(3);
    expect(findForbiddenFields(row)).toEqual([]);
  });

  it('FR-007 bulk score projects to a review cue and gives no cue when no factor was measured', () => {
    const measured = toReviewRequiredScoreCue({
      student_id: 's2',
      student_name: 'Ada',
      risk_score: 50,
      risk_level: 'high',
      factors: [
        {
          factor: 'attendance',
          weight: 0.5,
          description: 'Attendance rate 40%',
        },
        { factor: 'academic', weight: 0.5, description: 'Average grade 60%' },
      ],
      calculated_at: '2026-11-10T00:00:00.000Z',
    });
    expect(measured.cue?.state).toBe('SUGGESTED');
    expect(measured.cue?.reasonCodes).toEqual([
      'LOW_ATTENDANCE_SIGNAL',
      'LOW_ACADEMIC_SIGNAL',
    ]);
    expect(findForbiddenFields(measured)).toEqual([]);

    const unmeasured = toReviewRequiredScoreCue({
      student_id: 's3',
      risk_score: 0,
      risk_level: 'low',
      factors: [],
      calculated_at: '2026-11-10T00:00:00.000Z',
    });
    expect(unmeasured.cue).toBeNull();
    expect(JSON.stringify(unmeasured)).not.toMatch(
      /riskScore|risk_score|riskLevel|risk_level/,
    );
  });
});
