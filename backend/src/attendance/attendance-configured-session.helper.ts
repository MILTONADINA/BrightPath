import { canonicalId } from '../common/validation/canonical-uuid';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { membershipRoster } from '../enrolment-read/membership-roster.helper';
import type { MembershipReader } from '../enrolment-read/membership-store';
import { excludingSuperseded } from '../enrolment-read/superseded.helper';

export const CONFIGURED_SESSION_SELECT = {
  id: true,
  organization_id: true,
  cohort_id: true,
  session_date: true,
  configured_session_id: true,
  policy_version_id: true,
  roster_version: true,
  status: true,
  opened_at: true,
  open_intent_id: true,
} as const;

export type ConfiguredSessionRow = Prisma.attendance_sessionsGetPayload<{
  select: typeof CONFIGURED_SESSION_SELECT;
}>;

export interface ConfiguredSessionView {
  id: string;
  organization_id: string;
  cohort_id: string;
  session_date: string;
  configured_session_id: string;
  policy_version_id: string;
  roster_version: number;
  status: string;
  opened_at: string;
}

export function toConfiguredSessionView(
  row: ConfiguredSessionRow,
): ConfiguredSessionView {
  return {
    id: row.id,
    organization_id: row.organization_id,
    cohort_id: row.cohort_id,
    session_date: row.session_date.toISOString().slice(0, 10),
    configured_session_id: row.configured_session_id,
    policy_version_id: row.policy_version_id,
    roster_version: row.roster_version,
    status: row.status,
    opened_at: row.opened_at.toISOString(),
  };
}

/** Parse a YYYY-MM-DD local day to the UTC-midnight instant that stores it. */
export function parseSessionDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_DATE_INVALID,
      'session_date must be a real calendar date (YYYY-MM-DD)',
    );
  }
  return date;
}

/** Does the published policy configure this session id? */
export function policyConfiguresSession(
  configuration: Prisma.JsonValue | null,
  configuredSessionId: string,
): boolean {
  if (
    !configuration ||
    typeof configuration !== 'object' ||
    Array.isArray(configuration)
  ) {
    return false;
  }
  const sessions = (configuration as Record<string, unknown>).sessions;
  if (!Array.isArray(sessions)) return false;
  return sessions.some(
    (s) =>
      s !== null &&
      typeof s === 'object' &&
      (s as Record<string, unknown>).id === configuredSessionId,
  );
}

/**
 * Enrolled learners of a cohort on a given day, in the same tenant and school.
 * The roster is the set every learner must be marked against; a truncated roster
 * would let a commit omit learners, so this read is complete.
 */
export async function loadConfiguredRoster(
  prisma: Pick<
    PrismaService | Prisma.TransactionClient,
    'student_enrollments'
  > &
    MembershipReader,
  tenantId: string,
  organizationId: string,
  cohortId: string,
  sessionDate: Date,
): Promise<string[]> {
  const members = await membershipRoster(
    prisma,
    { tenantId, organizationId, asOf: sessionDate },
    (m) => m.classId === canonicalId(cohortId),
  );
  const enrolled = await prisma.student_enrollments.findMany({
    // prisma-scan-allow-unbounded -- roster completeness: a page would let a
    // commit omit enrolled learners. distinct on student_id bounds duplicates.
    where: excludingSuperseded(
      {
        tenant_id: tenantId,
        class_sections: { class_id: cohortId, tenant_id: tenantId },
        students: { tenant_id: tenantId, organization_id: organizationId },
        enrollment_date: { lte: sessionDate },
        OR: [
          { completion_date: null },
          { completion_date: { gte: sessionDate } },
        ],
        AND: [
          { OR: [{ deleted_at: null }, { deleted_at: { gte: sessionDate } }] },
        ],
      },
      members.superseded,
    ),
    select: { student_id: true },
    distinct: ['student_id'],
  });
  return [
    ...new Set([
      ...enrolled.map((e) => e.student_id),
      ...members.placed.map((m) => m.learnerId),
    ]),
  ].sort();
}

/** Find a session by open intent, inside the caller's tenant AND school. */
export function findSessionByOpenIntent(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  intentId: string,
): Promise<ConfiguredSessionRow | null> {
  return prisma.attendance_sessions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      open_intent_id: intentId,
    },
    select: CONFIGURED_SESSION_SELECT,
  });
}

/** Find the single aggregate for a cohort, day and configured session. */
export function findSessionByNaturalKey(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  cohortId: string,
  sessionDate: Date,
  configuredSessionId: string,
): Promise<ConfiguredSessionRow | null> {
  return prisma.attendance_sessions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      cohort_id: cohortId,
      session_date: sessionDate,
      configured_session_id: configuredSessionId,
    },
    select: CONFIGURED_SESSION_SELECT,
  });
}
