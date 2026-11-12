import { InternalServerErrorException } from '@nestjs/common';
import { assertAnalyticsResponseShape } from './lms-analytics-policy-guard.helper';
import { findForbiddenFields } from './lms-analytics-recognition.helper';
import { computeAtRiskStudents } from './engagement-risk.util';
import { toReviewRequiredCueRow } from './legacy-risk-cue.helper';

/**
 * FR-002 (feature 63): no quality, rank, percentile, sentiment or risk-level
 * field in any analytics response unless an approved, contestable model exists.
 */
describe('FR-002 analytics response shape', () => {
  it('flags forbidden fields at any depth, including inside arrays', () => {
    const payload = {
      rows: [
        { value: 3, detail: { quality: 0.9 } },
        { percentile: 80, nested: [{ sentiment: 'positive' }] },
      ],
    };
    expect(findForbiddenFields(payload).sort()).toEqual(
      [
        'rows[0].detail.quality',
        'rows[1].percentile',
        'rows[1].nested[0].sentiment',
      ].sort(),
    );
  });

  it('does not flag the allowed indicator projection', () => {
    const projection = {
      definitionId: 'def-1',
      version: 2,
      value: 4,
      completeness: { present: ['forum'], missing: ['material'], stale: [] },
    };
    expect(findForbiddenFields(projection)).toEqual([]);
    expect(
      assertAnalyticsResponseShape(projection, 'participation.indicators'),
    ).toBe(projection);
  });

  it('fails closed with a coded error that names no values', () => {
    let thrown: unknown;
    try {
      assertAnalyticsResponseShape(
        { rows: [{ riskScore: 91, studentId: 'secret-learner' }] },
        'analytics.students-at-risk',
      );
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(InternalServerErrorException);
    expect(
      JSON.stringify((thrown as InternalServerErrorException).getResponse()),
    ).not.toContain('secret-learner');
    expect((thrown as InternalServerErrorException).getResponse()).toEqual({
      code: 'ANALYTICS.RESPONSE.FORBIDDEN_FIELD',
      surface: 'analytics.students-at-risk',
    });
  });

  it('FR-002 legacy riskScore/riskLevel output is refused at the response boundary; the cue projection passes', () => {
    // The raw legacy scorer still computes riskScore and riskLevel internally,
    // so it stays a negative control: it must be refused if returned as-is.
    const legacy = computeAtRiskStudents(
      [{ id: 's1', admission_number: 'A1', profiles: { full_name: 'X' } }],
      [{ student_id: 's1', _avg: { marks_obtained: 20 } }],
      [{ student_id: 's1', status: 'absent', _count: { _all: 9 } }],
    );
    expect(legacy.length).toBe(1);
    expect(findForbiddenFields(legacy).sort()).toEqual(
      ['[0].riskLevel', '[0].riskScore'].sort(),
    );
    const projected = legacy.map(toReviewRequiredCueRow);
    expect(findForbiddenFields(projected)).toEqual([]);
    expect(
      assertAnalyticsResponseShape(projected, 'analytics.students-at-risk'),
    ).toBe(projected);
  });
});
