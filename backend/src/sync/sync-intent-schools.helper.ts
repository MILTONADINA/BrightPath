import { ForbiddenException, type HttpException } from '@nestjs/common';
import { requireAttendanceCaptureGrants } from '../attendance/attendance-capture-grant.helper';
import { grantSchools } from '../auth/role-grants/school-capability-grants.helper';
import type { RouteSchool } from '../auth/role-grants/staff-grant-route';

/**
 * Where a stored phone intent acts (feature 57 `sync.replay`, PROVISIONAL): the
 * one school where the caller holds the attendance capture grant now. Two such
 * schools, none, or any operation but the attendance mark answer null, which is
 * the route's refusal. The operation service reads grant and class again.
 */
const captureSchool: RouteSchool = async ({ request, prisma, tenantId }) => {
  const schools = grantSchools(
    await requireAttendanceCaptureGrants(prisma, request.user.sub, tenantId),
  );
  return schools.length === 1 ? schools[0] : null;
};

const onlyAttendanceMarks = (items: unknown): boolean =>
  Array.isArray(items) &&
  items.length > 0 &&
  items.length <= 100 &&
  items.every(
    (item: unknown) =>
      !!item &&
      typeof item === 'object' &&
      'operation_id' in item &&
      item.operation_id === 'attendance_records.upsert',
  );

/** POST /sync/intents. */
export const syncIntentSchool: RouteSchool = (input) =>
  onlyAttendanceMarks([input.request.body])
    ? captureSchool(input)
    : Promise.resolve(null);

/** POST /sync/intents/batch. */
export const syncIntentBatchSchool: RouteSchool = (input) => {
  const body: unknown = input.request.body;
  return body &&
    typeof body === 'object' &&
    'items' in body &&
    onlyAttendanceMarks(body.items)
    ? captureSchool(input)
    : Promise.resolve(null);
};

/** GET /sync/intents/:intentId/status. */
export const syncIntentStatusSchool: RouteSchool = captureSchool;

/** The intent routes' answer to a caller they do not admit: names nothing. */
export const syncIntentRefused = (): HttpException => new ForbiddenException();
