import { Prisma, type course_session_batches } from '@prisma/client';
import { assertSessionVersionsValid } from './tertiary-attendance-sessions-flow.helper';
import type { TertiaryAttendanceScope } from './tertiary-attendance-store.port';
import type { AttendanceTx } from './tertiary-attendance-prisma-access.helper';
import { staffAssignmentFacts } from './tertiary-attendance-prisma-batches.helper';
import { PrismaTertiaryAttendanceSources } from './tertiary-attendance-prisma-sources.helper';
import { batchSessions } from './tertiary-attendance-prisma-session-rows.helper';

/**
 * FR-008: the publication rechecks every session's sources inside its own
 * transaction, after it has serialised, and share-locks them until commit. The
 * check made before the transaction may be stale by the time the lock is won.
 */
export async function assertPublicationSources(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  batch: course_session_batches,
): Promise<void> {
  const sessions = await batchSessions(tx, scope, batch.id);
  const assignments = [...new Set(sessions.map((s) => s.staffAssignmentId))];
  // Ending an assignment now waits for this publication to commit.
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM public.tertiary_lecturer_assignments
    WHERE tenant_id = ${scope.tenantId}::uuid
      AND organization_id = ${scope.organizationId}::uuid
      AND id IN (${Prisma.join(assignments.map((id) => Prisma.sql`${id}::uuid`))})
    ORDER BY id FOR SHARE`);
  const sources = new PrismaTertiaryAttendanceSources(tx);
  await assertSessionVersionsValid(
    {
      offeringFacts: (s, offeringId, periodId) =>
        sources.offeringFacts(s, offeringId, periodId, true),
      staffAssignment: (s, id) => staffAssignmentFacts(tx, s, id),
    },
    scope,
    batch.offering_id,
    batch.period_id,
    sessions,
  );
}
