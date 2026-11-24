import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RolesGuard } from '../auth/roles.guard';
import { GradeAssessmentDetailReadGuard } from './grades-assessment-detail-read.guard';
import { GradesVerificationController } from './grades-verification.controller';

/**
 * INV-AUTHZ-046: a class-level RolesGuard runs before a handler guard, so it
 * would refuse the grant-only administrator on the detail read before the
 * additive GradeAssessmentDetailReadGuard is consulted. The label guard must
 * sit on each label-gated handler instead (the enrolment-exit and students
 * controller layout).
 */
describe('INV-AUTHZ-046 grade verification controller guard order', () => {
  const handlerOf = (name: string): object =>
    Reflect.get(GradesVerificationController.prototype, name) as object;
  const guardsOf = (target: object) =>
    (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[] | undefined) ??
    [];
  const handlers = Object.getOwnPropertyNames(
    GradesVerificationController.prototype,
  ).filter((name) => name !== 'constructor');

  it('BP-GRADE-APPROVE-001: the controller applies no label guard to every route', () => {
    expect(guardsOf(GradesVerificationController)).not.toContain(RolesGuard);
  });

  it('BP-GRADE-APPROVE-001: the detail read is guarded only by its additive read guard', () => {
    const detail = handlers.filter((name) =>
      guardsOf(handlerOf(name)).includes(GradeAssessmentDetailReadGuard),
    );
    expect(detail).toHaveLength(1);
    expect(guardsOf(handlerOf(detail[0]))).not.toContain(RolesGuard);
  });

  it('BP-GRADE-APPROVE-001: every other route keeps its label guard', () => {
    const others = handlers.filter(
      (name) =>
        !guardsOf(handlerOf(name)).includes(GradeAssessmentDetailReadGuard),
    );
    expect(others.length).toBeGreaterThan(0);
    for (const name of others)
      expect(guardsOf(handlerOf(name))).toContain(RolesGuard);
  });
});
