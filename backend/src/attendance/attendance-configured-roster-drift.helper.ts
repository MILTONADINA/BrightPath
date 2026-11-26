import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { loadConfiguredRoster } from './attendance-configured-session.helper';

/** The open session whose frozen roster is checked against current enrolment. */
export interface DriftSession {
  id: string;
  cohort_id: string;
  session_date: Date;
}

/** Membership change applied to the open roster; counts only (FR-018: no learner ids). */
export interface RosterDrift {
  added_count: number;
  removed_count: number;
  current_roster_version: number;
}

/**
 * G5.4 / FR-007 (BP-BLUEPRINT-0473): a learner enrolled or withdrawn after the
 * session opened is roster drift. It is never silently applied to a commit:
 * inside the commit's serializable unit the frozen roster is compared with the
 * cohort's current enrolment for the session day. On drift the open roster takes
 * the change (a joiner is added UNMARKED, a leaver's still-open row is removed,
 * each bumping roster_version through the database guard) and the caller refuses
 * the commit with a typed roster conflict, so the teacher reloads and reviews.
 */
export async function applyRosterDrift(
  tx: Prisma.TransactionClient,
  scope: { tenantId: string; organizationId: string },
  session: DriftSession,
  frozen: readonly string[],
): Promise<RosterDrift | null> {
  const current = await loadConfiguredRoster(
    tx,
    scope.tenantId,
    scope.organizationId,
    session.cohort_id,
    session.session_date,
  );
  const frozenSet = new Set(frozen);
  const currentSet = new Set(current);
  const added = current.filter((id) => !frozenSet.has(id));
  const removed = frozen.filter((id) => !currentSet.has(id));
  if (added.length === 0 && removed.length === 0) return null;
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    session_id: session.id,
  };
  if (added.length > 0) {
    await tx.attendance_session_marks.createMany({
      data: added.map((learnerId) => ({
        ...where,
        learner_id: learnerId,
        status: 'UNMARKED',
      })),
    });
  }
  if (removed.length > 0) {
    await tx.attendance_session_marks.deleteMany({
      where: { ...where, learner_id: { in: removed } },
    });
  }
  const after = await tx.attendance_sessions.findFirstOrThrow({
    where: {
      id: session.id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { roster_version: true },
  });
  return {
    added_count: added.length,
    removed_count: removed.length,
    current_roster_version: after.roster_version,
  };
}

export function rosterDriftConflict(
  baseRosterVersion: number,
  drift: RosterDrift,
): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
    'Learners joined or left this class since the roster was loaded; reload and review',
    { base_roster_version: baseRosterVersion, ...drift },
  );
}
