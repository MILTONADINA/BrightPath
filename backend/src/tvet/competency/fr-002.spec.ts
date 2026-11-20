import {
  legacyTvetStoredOverallResult,
  projectTvetAssessmentRow,
  storedTvetOverallResult,
} from './tvet-competency-legacy-projection';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

describe('FR-002 no default-to-failure on creation or enrolment', () => {
  const rule = tvetRuleFixture({
    vocabulary: {
      competent: ['competent'],
      notYetCompetent: ['not_yet_competent'],
    },
  });
  const row = {
    id: 'r1',
    assessor_id: 'a1',
    theory_result: null,
    practical_result: null,
  };

  it('BP-BLUEPRINT-0610-001 FR-002 a row with no component outcome projects unassessed despite the legacy default', () => {
    const d = projectTvetAssessmentRow(rule, {
      ...row,
      overall_result: 'not_yet_competent',
    });
    expect(d.state).toBe('unassessed');
    expect(d.result).toBeNull();
  });

  it('BP-BLUEPRINT-0610-001 FR-002 a new row with nothing recorded is stored unassessed, never a failure value', () => {
    expect(storedTvetOverallResult(rule, row)).toBe('unassessed');
    expect(legacyTvetStoredOverallResult(undefined, undefined)).toBe(
      'unassessed',
    );
    expect(legacyTvetStoredOverallResult(null, '')).toBe('unassessed');
  });

  it('BP-BLUEPRINT-0610-001 FR-002 a row with only one component is pending, not not_yet_competent', () => {
    expect(legacyTvetStoredOverallResult('competent', null)).toBe('pending');
    expect(legacyTvetStoredOverallResult(undefined, 'not_yet_competent')).toBe(
      'pending',
    );
    expect(
      projectTvetAssessmentRow(rule, {
        ...row,
        theory_result: 'competent',
        overall_result: 'not_yet_competent',
      }).state,
    ).toBe('pending');
  });

  it('BP-BLUEPRINT-0610-001 FR-002 only a fully recorded row carries an assessed value', () => {
    expect(
      storedTvetOverallResult(rule, {
        ...row,
        theory_result: 'competent',
        practical_result: 'competent',
      }),
    ).toBe('competent');
  });
});
