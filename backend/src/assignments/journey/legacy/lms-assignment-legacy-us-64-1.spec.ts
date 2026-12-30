import { AssignmentsAdminController } from '../../assignments-admin.controller';
import { AssignmentsService } from '../../assignments.service';
import { LmsJourneyAdmissionGuard } from '../lms-assignment-journey-admission.guard';
import { codeOf } from '../lms-assignment-journey.spec-helper';
import {
  admissionCode,
  routeGuards,
  routeIsDeprecated,
} from './lms-assignment-legacy.spec-helper';

/**
 * US-64.1 (legacy cutover): a teacher publishes only through the versioned
 * POST /assignments/:id/publications. The legacy flag-flip route is deprecated, denied with
 * the registered disabled response while no profile admits it, and refuses even if reached.
 */
describe('US-64.1 the legacy publish route cannot publish outside a version', () => {
  const handler = AssignmentsAdminController.prototype.publish;

  it('is deprecated in favour of POST /assignments/:id/publications', () => {
    expect(routeIsDeprecated(handler)).toBe(true);
    const op = Reflect.getMetadata('swagger/apiOperation', handler) as {
      description: string;
    };
    expect(op.description).toContain('POST /assignments/:id/publications');
  });

  it('answers RELEASE.OPERATION.DISABLED for every profile the journey does not admit', async () => {
    expect(routeGuards(handler)).toContain(LmsJourneyAdmissionGuard);
    for (const profile of [undefined, 'FIRST_SCHOOL_PORTAL_V1', 'UNKNOWN']) {
      expect(
        await admissionCode(AssignmentsAdminController, handler, profile),
      ).toBe('RELEASE.OPERATION.DISABLED');
    }
  });

  it('a reached handler still answers LEGACY_PATH_DENIED through the service', async () => {
    const service = {
      publish: jest.fn().mockRejectedValue(new Error('denied')),
    };
    const controller = new AssignmentsAdminController(service as never);
    await expect(
      controller.publish('a-1', {
        user: { sub: 'u1', tenant_id: 't1' },
      } as never),
    ).rejects.toThrow('denied');
    const real = new AssignmentsService({} as never, {} as never);
    expect(await codeOf(real.publish('a-1', 't1', 'u1'))).toBe(
      'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
    );
  });
});
