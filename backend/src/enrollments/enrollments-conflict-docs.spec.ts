import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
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
    [StudentsLifecycleController, 'updateStatus'],
    [StudentsEnrollOpsController, 'importRecord'],
    [StudentsEnrollOpsController, 'assignClass'],
    [StudentsController, 'create'],
    [StudentsBulkImportController, 'bulkImportStudents'],
    [EnrollmentsMutationsController, 'create'],
    [EnrollmentsMutationsController, 'update'],
    [EnrollmentsMutationsController, 'withdraw'],
    [EnrollmentsMutationsController, 'transfer'],
    [EnrollmentsMutationsController, 'complete'],
    [EnrollmentsBulkController, 'bulkEnroll'],
    [EnrollmentsBulkController, 'bulkEnrollStudents'],
    [EnrollmentsBulkController, 'promote'],
    [EnrollmentsBulkController, 'batchPromote'],
    [EnrollmentsBulkController, 'batchWithdraw'],
  ] as const)('%p.%s', (controller, method) => {
    expect(Object.keys(responses(controller, method))).toContain('409');
  });
});

describe('touched list routes publish a typed 200 schema', () => {
  it.each([
    [EnrollmentsController, 'findAll', false],
    [StudentEnrollmentsCompatController, 'list', true],
    [StudentsProfileController, 'getCounselingSessions', true],
  ] as const)('%p.%s', (controller, method, isArray) => {
    const ok = responses(controller, method)['200'];
    expect(ok.type).toBeDefined();
    expect(ok.isArray ?? false).toBe(isArray);
  });
});
