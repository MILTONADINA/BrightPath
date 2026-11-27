import { AssignmentsService } from '../../assignments.service';
import { AssignmentsAdminController } from '../../assignments-admin.controller';
import { LmsJourneyAdmissionGuard } from '../lms-assignment-journey-admission.guard';
import { LMS_JOURNEY_OPERATION } from '../lms-assignment-journey.operations';
import {
  ASSIGNMENT,
  TEACHER,
  TENANT,
  asPrisma,
  codeOf,
  journeyPrismaMock,
} from '../lms-assignment-journey.spec-helper';
import {
  admissionCode,
  routeGuards,
  routeOperation,
} from './lms-assignment-legacy.spec-helper';

/**
 * FR-001 (legacy cutover): publishing creates one immutable version with a server-derived
 * audience, so the legacy PATCH /assignments/:id/publish can no longer flip is_published
 * without a version, and it takes no audience or recipient input.
 */
describe('FR-001 legacy publish no longer flips is_published without a version', () => {
  it('the service refuses and writes nothing to lms_assignments or any journey table', async () => {
    const prisma = journeyPrismaMock();
    const lms = prisma.lms_assignments as unknown as Record<string, jest.Mock>;
    lms.update = jest.fn();
    const service = new AssignmentsService(asPrisma(prisma), {} as never);
    expect(await codeOf(service.publish(ASSIGNMENT, TENANT, TEACHER))).toBe(
      'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
    );
    expect(lms.update).not.toHaveBeenCalled();
    expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    expect(prisma.assignment_versions.create).not.toHaveBeenCalled();
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
  });

  it('the route is admitted only for the catalogued PUBLISH operation and takes no body', async () => {
    const handler = AssignmentsAdminController.prototype.publish;
    expect(routeGuards(handler)).toContain(LmsJourneyAdmissionGuard);
    expect(routeOperation(handler)).toBe(LMS_JOURNEY_OPERATION.PUBLISH);
    expect(await admissionCode(AssignmentsAdminController, handler)).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    // (id, req) only: the client can supply neither recipients nor an audience list.
    expect(handler.length).toBe(2);
  });
});
