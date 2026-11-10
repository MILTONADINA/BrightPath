import { currentAssessmentGradeWhere } from './grades-learner-visibility.helper';

// BP-GRADE-WITHDRAW-001 / BP-GRADE-PUBLISH-001 canary (feature-01 FR-009, FR-011):
// a withdrawn grade is soft-deleted with withdrawn_at set and must not reach a
// staff result list, count or page. The assessment result projection's predicate
// is the gate the list, count and page reads all share.
describe('withdrawn and unpublished grade canary: assessment result projection', () => {
  it('excludes withdrawn grades: the shared predicate requires deleted_at null', () => {
    const where = currentAssessmentGradeWhere('a1', 't1');

    expect(where).toMatchObject({
      deleted_at: null,
      assessment_id: 'a1',
      tenant_id: 't1',
    });
  });

  it('a withdrawn row fails the predicate while a live row passes it', () => {
    const where = currentAssessmentGradeWhere('a1', 't1');
    const withdrawn = {
      deleted_at: new Date('2026-11-09T12:00:00Z'),
      withdrawn_at: new Date('2026-11-09T12:00:00Z'),
    };
    const live = { deleted_at: null, withdrawn_at: null };
    const passes = (row: { deleted_at: Date | null }) =>
      where.deleted_at === null && row.deleted_at === null;

    expect(passes(withdrawn)).toBe(false);
    expect(passes(live)).toBe(true);
  });

  it('second tenant: the predicate is bound to the caller tenant, never another', () => {
    expect(currentAssessmentGradeWhere('a1', 't2')).toMatchObject({
      tenant_id: 't2',
    });
    expect(currentAssessmentGradeWhere('a1', 't1').tenant_id).not.toBe('t2');
  });
});
