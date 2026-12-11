import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsBatchWithdrawController } from './enrollments-batch-withdraw.controller';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentCreateController } from './enrollment-create.controller';
import { EnrolmentExitController } from './enrolment-exit.controller';
import { EnrollmentsClassQueriesController } from './enrollments-class-queries.controller';
import { EnrollmentsController } from './enrollments.controller';
import { StudentEnrollmentsCompatController } from './student-enrollments-compat.controller';
import { StudentsEnrollOpsController } from '../students/students-enroll-ops.controller';
import { StudentsBulkImportController } from '../students/students-bulk-import.controller';
import { StudentsController } from '../students/students.controller';
import { StudentsLifecycleController } from '../students/students-lifecycle.controller';
import { StudentsProfileController } from '../students/students-profile.controller';

/**
 * A route that throws `ConflictException` (409) publishes it, so generated
 * clients model the conflict instead of an undocumented status. The throw
 * sites: student-status-transition.helper.ts, enrollment-capacity-guard.ts,
 * enrollment-serializable-transaction.ts, enrollments-mutations-transfer.helper.ts,
 * enrollments-query.service.ts (single-create natural key) and
 * students-enroll-ops.service.ts (profile already linked).
 */
const responses = (controller: { prototype: object }, method: string) =>
  Reflect.getMetadata(
    'swagger/apiResponse',
    (controller.prototype as Record<string, object>)[method],
  ) as Record<string, { type?: unknown; isArray?: boolean }>;

describe('conflict-throwing mutations publish 409', () => {
  it.each([
    [StudentsLifecycleController, 'update'],
    [StudentsLifecycleController, 'updateStatus'],
    [StudentsEnrollOpsController, 'importRecord'],
    [StudentsEnrollOpsController, 'assignClass'],
    [StudentsController, 'create'],
    [StudentsBulkImportController, 'bulkImportStudents'],
    [EnrollmentCreateController, 'create'],
    [EnrollmentsMutationsController, 'update'],
    // Feature 14: withdraw moved to EnrolmentExitController (same path/id).
    [EnrolmentExitController, 'withdraw'],
    [EnrollmentsMutationsController, 'transfer'],
    [EnrollmentsMutationsController, 'complete'],
    [EnrollmentsBulkController, 'bulkEnroll'],
    [EnrollmentsBulkController, 'bulkEnrollStudents'],
    [EnrollmentsBulkController, 'promote'],
    [EnrollmentsBulkController, 'batchPromote'],
    [EnrollmentsBatchWithdrawController, 'batchWithdraw'],
  ] as const)('%p.%s', (controller, method) => {
    expect(Object.keys(responses(controller, method))).toContain('409');
  });
});

describe('GET /enrollments/check publishes a nullable typed 200', () => {
  it('the 200 is a nullable reference to the enrolment row schema', () => {
    const ok = Reflect.getMetadata(
      'swagger/apiResponse',
      EnrollmentsController.prototype.checkExisting,
    )['200'];
    expect(ok.schema).toMatchObject({
      nullable: true,
      allOf: [{ $ref: expect.stringContaining('EnrollmentRowResponseDto') }],
    });
  });
});

describe('touched list routes publish a typed 200 schema', () => {
  it.each([
    [EnrollmentsController, 'findAll', false],
    [StudentEnrollmentsCompatController, 'list', true],
    [StudentsProfileController, 'getCounselingSessions', true],
    [EnrollmentsController, 'findByStudent', true],
    [EnrollmentsController, 'findByStudentDetailed', true],
    [EnrollmentsClassQueriesController, 'findByClass', true],
    [EnrollmentsClassQueriesController, 'findByClassDetailed', true],
    [EnrollmentsClassQueriesController, 'findOne', false],
  ] as const)('%p.%s', (controller, method, isArray) => {
    const ok = responses(controller, method)['200'];
    expect(ok.type).toBeDefined();
    expect(ok.isArray ?? false).toBe(isArray);
  });
});
