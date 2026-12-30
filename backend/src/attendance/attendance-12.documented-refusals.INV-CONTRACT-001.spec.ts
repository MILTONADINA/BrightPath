import { AttendanceController } from './attendance.controller';
import { AttendanceSessionsController } from './attendance-sessions.controller';
import { AttendanceWriteController } from './attendance-write.controller';

/**
 * attendance-12 (INV-CONTRACT-001, INV-CONTRACT-004): every typed refusal a
 * handler's own path can send is documented in OpenAPI. The statuses below are
 * the ones the module's service specs already assert (409 approved/concurrent
 * register: attendance-register-integrity, attendance-mark-atomicity; 400
 * ATTENDANCE.DATE.INVALID: attendance-record-update-day, attendance-sessions
 * service; 404 mark-path unresolved class: attendance-mark.service).
 */
function documented(
  controller: { prototype: object },
  handler: string,
): number[] {
  const responses: Record<string, unknown> =
    Reflect.getMetadata(
      'swagger/apiResponse',
      (controller.prototype as Record<string, object>)[handler],
    ) ?? {};
  return Object.keys(responses).map(Number);
}

describe('attendance-12: undocumented refusals are in the OpenAPI metadata', () => {
  const cases: Array<[string, { prototype: object }, string, number[]]> = [
    [
      'PATCH records/:id',
      AttendanceController,
      'updateRecord',
      [400, 404, 409],
    ],
    ['DELETE records/:id', AttendanceController, 'removeRecord', [404, 409]],
    ['POST records', AttendanceWriteController, 'createRecord', [400, 409]],
    ['POST entries', AttendanceWriteController, 'upsertEntry', [409]],
    [
      'POST entries/bulk',
      AttendanceWriteController,
      'bulkUpsertEntries',
      [409],
    ],
    [
      'POST records/bulk',
      AttendanceWriteController,
      'markBulkAttendance',
      [400, 404, 409],
    ],
    [
      'POST sessions',
      AttendanceSessionsController,
      'createSession',
      [400, 409],
    ],
  ];

  it.each(cases)(
    '%s documents its refusals',
    (_route, controller, handler, statuses) => {
      expect(documented(controller, handler)).toEqual(
        expect.arrayContaining(statuses),
      );
    },
  );
});

describe('attendance-12: documenting a refusal keeps the documented 201', () => {
  // Declaring any @ApiResponse makes Swagger drop its implicit success, so the
  // routes whose 201 was implicit declare it again, unchanged on the wire.
  it.each([['upsertEntry'], ['bulkUpsertEntries'], ['markBulkAttendance']])(
    '%s still documents 201',
    (handler) => {
      expect(documented(AttendanceWriteController, handler)).toContain(201);
    },
  );
});
