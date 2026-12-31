import { Prisma, type course_session_batches } from '@prisma/client';
import { notAssignedLecturer } from './tertiary-attendance-lecturer.helper';
import type { AttendanceTx } from './tertiary-attendance-prisma-access.helper';
import { batchSessions } from './tertiary-attendance-prisma-session-rows.helper';
import type { TertiaryAttendanceScope } from './tertiary-attendance-store.port';

/**
 * features/feature-85, "Assigned-lecturer binding inside the write": the named
 * assignments that are still current, with their lecturer, share-locked so none
 * can end before the publication commits.
 */
async function lockCurrentAssignments(
  tx: Pick<AttendanceTx, '$queryRaw' | 'course_sessions'>,
  scope: TertiaryAttendanceScope,
  batch: course_session_batches,
): Promise<{ ids: string[]; lecturers: Map<string, string | null> }> {
  const sessions = await batchSessions(tx, scope, batch.id);
  const ids = [
    ...new Set(sessions.map((s) => s.staffAssignmentId.toLowerCase())),
  ];
  if (ids.length === 0) return { ids, lecturers: new Map() };
  const rows = await tx.$queryRaw<
    { id: string; user_id: string | null }[]
  >(Prisma.sql`
    SELECT a.id, st.user_id FROM public.tertiary_lecturer_assignments a
    JOIN public.staff st ON st.tenant_id = ${scope.tenantId}::uuid
      AND st.organization_id = ${scope.organizationId}::uuid
      AND st.id = a.staff_id AND st.deleted_at IS NULL
    WHERE a.tenant_id = ${scope.tenantId}::uuid
      AND a.organization_id = ${scope.organizationId}::uuid
      AND a.offering_id = ${batch.offering_id}::uuid AND a.ended_at IS NULL
      AND a.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
    ORDER BY a.id FOR SHARE OF a, st`);
  return { ids, lecturers: new Map(rows.map((r) => [r.id, r.user_id])) };
}

/** The publisher still holds every assignment of the batch being published. */
export async function assertPublisherHoldsBatch(
  tx: Pick<AttendanceTx, '$queryRaw' | 'course_sessions'>,
  scope: TertiaryAttendanceScope,
  batch: course_session_batches,
  publisherId: string,
): Promise<void> {
  const { ids, lecturers } = await lockCurrentAssignments(tx, scope, batch);
  if (ids.length === 0 || ids.some((id) => lecturers.get(id) !== publisherId))
    throw notAssignedLecturer();
}

/**
 * Publishing hides the live batch, so it may name no other lecturer's current
 * assignment. An ended assignment does not block its replacement.
 */
export async function assertSupersedesOnlyOwn(
  tx: Pick<AttendanceTx, '$queryRaw' | 'course_sessions'>,
  scope: TertiaryAttendanceScope,
  live: course_session_batches,
  publisherId: string,
): Promise<void> {
  const { lecturers } = await lockCurrentAssignments(tx, scope, live);
  if ([...lecturers.values()].some((userId) => userId !== publisherId))
    throw notAssignedLecturer();
}
