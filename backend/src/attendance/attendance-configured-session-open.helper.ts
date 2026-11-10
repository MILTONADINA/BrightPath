import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';
import { isUniqueViolation } from './attendance-intent.helper';
import {
  CONFIGURED_SESSION_SELECT,
  ConfiguredSessionRow,
  ConfiguredSessionView,
  findSessionByNaturalKey,
  findSessionByOpenIntent,
  loadConfiguredRoster,
  policyConfiguresSession,
  toConfiguredSessionView,
} from './attendance-configured-session.helper';

/** The open request, resolved to its authorized school and parsed day. */
export interface OpenRequest {
  tenantId: string;
  organizationId: string;
  cohortId: string;
  sessionDate: Date;
  configuredSessionId: string;
}

function sameOpenRequest(row: ConfiguredSessionRow, req: OpenRequest): boolean {
  return (
    row.cohort_id === req.cohortId &&
    row.session_date.getTime() === req.sessionDate.getTime() &&
    row.configured_session_id === req.configuredSessionId
  );
}

/** The aggregate this intent already opened, or null. Same intent, other request: 409. */
export async function openByIntent(
  prisma: PrismaService,
  intentId: string,
  req: OpenRequest,
): Promise<ConfiguredSessionView | null> {
  const row = await findSessionByOpenIntent(
    prisma,
    req.tenantId,
    req.organizationId,
    intentId,
  );
  if (!row) return null;
  if (!sameOpenRequest(row, req)) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_INTENT_CONFLICT,
      'This intent was already used for a different session request',
    );
  }
  return toConfiguredSessionView(row);
}

/** The single existing aggregate for this cohort, day and configured session, or null. */
export async function existingOpenAsView(
  prisma: PrismaService,
  req: OpenRequest,
): Promise<ConfiguredSessionView | null> {
  const row = await findSessionByNaturalKey(
    prisma,
    req.tenantId,
    req.organizationId,
    req.cohortId,
    req.sessionDate,
    req.configuredSessionId,
  );
  return row ? toConfiguredSessionView(row) : null;
}

/**
 * Create the aggregate and its UNMARKED roster in one serializable unit. The
 * policy must be published and must configure the session id; the roster is the
 * school's enrolled learners for the cohort on that day.
 */
export async function createOpenAggregate(
  prisma: PrismaService,
  actorId: string,
  intentId: string,
  req: OpenRequest,
): Promise<ConfiguredSessionView> {
  const policy = await prisma.attendance_policy_versions.findFirst({
    where: {
      tenant_id: req.tenantId,
      organization_id: req.organizationId,
      status: 'published',
    },
    select: { id: true, configuration: true },
  });
  if (!policy) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
      'No published attendance policy; the school must publish one before sessions open',
    );
  }
  if (!policyConfiguresSession(policy.configuration, req.configuredSessionId)) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_SESSION_NOT_CONFIGURED,
      'The configured session is not part of the published attendance policy',
    );
  }
  const roster = await loadConfiguredRoster(
    prisma,
    req.tenantId,
    req.organizationId,
    req.cohortId,
    req.sessionDate,
  );
  try {
    const row: ConfiguredSessionRow = await runAttendanceSerializableTransaction(
      prisma,
      async (tx) => {
        const created = await tx.attendance_sessions.create({
          data: {
            tenant_id: req.tenantId,
            organization_id: req.organizationId,
            cohort_id: req.cohortId,
            session_date: req.sessionDate,
            configured_session_id: req.configuredSessionId,
            policy_version_id: policy.id,
            opened_by: actorId,
            open_intent_id: intentId,
          },
          select: { id: true },
        });
        if (roster.length > 0) {
          await tx.attendance_session_marks.createMany({
            data: roster.map((learnerId) => ({
              tenant_id: req.tenantId,
              organization_id: req.organizationId,
              session_id: created.id,
              learner_id: learnerId,
              status: 'UNMARKED',
            })),
          });
        }
        // The roster guard bumps roster_version per learner: re-read the stamp.
        return tx.attendance_sessions.findFirstOrThrow({
          where: {
            id: created.id,
            tenant_id: req.tenantId,
            organization_id: req.organizationId,
          },
          select: CONFIGURED_SESSION_SELECT,
        });
      },
    );
    return toConfiguredSessionView(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Lost race: the same intent, or the same day and session, opened concurrently.
    const winner =
      (await openByIntent(prisma, intentId, req)) ??
      (await existingOpenAsView(prisma, req));
    if (winner) return winner;
    throw error;
  }
}
