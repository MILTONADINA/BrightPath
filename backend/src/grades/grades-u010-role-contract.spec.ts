import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { GradesEnrollmentsController } from './grades-enrollments.controller';
import { GradesReadController } from './grades-read.controller';
import { GradesReportsController } from './grades-reports.controller';
import { GradesVerificationController } from './grades-verification.controller';
import { GradesWorkflowController } from './grades-workflow.controller';

function routeRoles(target: object, method: string): string[] {
  return Reflect.getMetadata(
    ROLES_KEY,
    (target as Record<string, unknown>)[method],
  ) as string[];
}

describe('R123/U010 grade leadership role contract', () => {
  it('keeps Director of Studies reachable on enrollment reads after writes', () => {
    const roles = routeRoles(
      GradesEnrollmentsController.prototype,
      'listEnrollments',
    );
    expect(roles).toContain(UserRole.DIRECTOR_OF_STUDIES);
  });

  it('admits Deputy Academics and Director of Studies to grade distributions', () => {
    const list = routeRoles(GradesReadController.prototype, 'findAll');
    const stats = routeRoles(
      GradesReportsController.prototype,
      'getGradeStatistics',
    );
    for (const role of [
      UserRole.DEPUTY_ACADEMICS,
      UserRole.DIRECTOR_OF_STUDIES,
    ]) {
      expect(list).toContain(role);
      expect(stats).toContain(role);
    }
  });

  it('keeps the advertised deputy approval and release actions reachable', () => {
    expect(
      routeRoles(GradesVerificationController.prototype, 'verifyAsHOD'),
    ).toContain(UserRole.DEPUTY_PRINCIPAL);
    expect(
      routeRoles(GradesWorkflowController.prototype, 'publishByAssessments'),
    ).toContain(UserRole.DEPUTY_ACADEMICS);
  });

  it('admits Exam Officer to the organization-bound alternate transcript route', () => {
    expect(
      routeRoles(GradesReportsController.prototype, 'getTranscript'),
    ).toContain(UserRole.EXAM_OFFICER);
  });
});
