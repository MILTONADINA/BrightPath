import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import {
  grantSchools,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { ATTENDANCE_CLASS_NOT_FOUND } from './attendance-read-scope.helper';
import { pageOf, type CursorPage } from './attendance-page.helper';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import { overlayCorrectedStatuses } from './attendance-roster-overlay.helper';
import {
  CONFIGURED_SESSION_SELECT,
  ConfiguredSessionRow,
  ConfiguredSessionView,
  toConfiguredSessionView,
} from './attendance-configured-session.helper';
import {
  ConfiguredRosterQueryDto,
  ConfiguredSessionsQueryDto,
} from './dto/attendance-configured-session.dto';

const SCHOOL_CONTEXT_MESSAGE =
  'An authorized school context is required for attendance sessions';
const SCHOOL_DIFFERS_MESSAGE =
  'Your profile school is not one your role authorizes for attendance';

/**
 * The school an attendance policy or session request acts in (ADR-006). It is the
 * school the route-authorizing role rows cover, never the profile school alone: a
 * profile school outside those schools is refused, and a role covering several
 * schools with no profile school is refused rather than guessed.
 */
export async function attendanceSchoolScope(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roleScope: ActorOrganizationScope,
): Promise<string> {
  if (roleScope.tenantWide) {
    const scope = await resolveAttendanceScope(
      prisma,
      actorId,
      SCHOOL_CONTEXT_MESSAGE,
    );
    if (scope.tenantId !== tenantId) {
      throw new ForbiddenException(SCHOOL_CONTEXT_MESSAGE);
    }
    return scope.organizationId;
  }
  const profile = await prisma.profiles.findUnique({
    where: { id: actorId },
    select: { tenant_id: true, organization_id: true, school_id: true },
  });
  if (!profile || profile.tenant_id !== tenantId) {
    throw new ForbiddenException(SCHOOL_CONTEXT_MESSAGE);
  }
  const profileOrganizationId = profile.organization_id ?? profile.school_id;
  if (profileOrganizationId) {
    if (roleScope.organizationIds.includes(profileOrganizationId)) {
      return profileOrganizationId;
    }
    throw new ForbiddenException(SCHOOL_DIFFERS_MESSAGE);
  }
  if (roleScope.organizationIds.length === 1) {
    return roleScope.organizationIds[0];
  }
  throw new ForbiddenException(SCHOOL_CONTEXT_MESSAGE);
}

/**
 * OWNER-GRANT-001: the caller's current role grants for the route capability
 * (SchoolCapabilityGuard, read from the grant store). No role label is read.
 */
export interface AttendanceReadAuthority {
  grants: readonly SchoolCapabilityGrant[];
}

export function attendanceReadAuthority(req: {
  schoolCapabilityGrants?: readonly SchoolCapabilityGrant[];
}): AttendanceReadAuthority {
  return { grants: req.schoolCapabilityGrants ?? [] };
}

/** A session in the caller's tenant AND a granted school, readable for its cohort, or 404. */
export async function readScopedSession(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  { grants }: AttendanceReadAuthority,
  sessionId: string,
): Promise<ConfiguredSessionRow> {
  const row = await prisma.attendance_sessions.findFirst({
    where: {
      id: sessionId,
      tenant_id: tenantId,
      organization_id: { in: grantSchools(grants) },
    },
    select: CONFIGURED_SESSION_SELECT,
  });
  const sessionNotFound = () =>
    new DomainException(
      ErrorCode.ATTENDANCE_SESSION_NOT_FOUND,
      'Attendance session not found',
    );
  if (!row) throw sessionNotFound();
  // INV-TENANCY-013: a session of a cohort the caller may not read answers
  // exactly like a missing session, never a 403 that confirms it exists.
  const cohortSchool = await readableCohortSchool(
    prisma,
    actorId,
    tenantId,
    row.cohort_id,
    grants,
    sessionNotFound,
  );
  if (cohortSchool !== row.organization_id) throw sessionNotFound();
  return row;
}

/**
 * INV-TENANCY-013 for a configured-attendance READ keyed by a cohort id: a
 * missing, sibling-school or unassigned cohort gets one `notFound()`. Writes
 * keep resolveGrantedAttendanceCohort's own refusals; route authorization
 * (no grant at all) is SchoolCapabilityGuard's 403 before this runs.
 */
async function readableCohortSchool(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  cohortId: string,
  grants: readonly SchoolCapabilityGrant[],
  notFound: () => Error,
): Promise<string> {
  try {
    return await resolveGrantedAttendanceCohort(
      prisma,
      actorId,
      tenantId,
      cohortId,
      grants,
    );
  } catch (error) {
    if (error instanceof ForbiddenException) throw notFound();
    throw error;
  }
}

export async function listConfiguredSessions(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  { grants }: AttendanceReadAuthority,
  query: ConfiguredSessionsQueryDto,
): Promise<CursorPage<ConfiguredSessionView>> {
  const organizationId = await readableCohortSchool(
    prisma,
    actorId,
    tenantId,
    query.cohort_id,
    grants,
    () => new NotFoundException(ATTENDANCE_CLASS_NOT_FOUND),
  );
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  const binding: ListCursorBinding & { keyKind: 'id' } = {
    endpoint: 'GET /attendance/configured-sessions',
    keyKind: 'id',
    tenantId,
    schoolIds: [organizationId],
    filter: { cohortId: query.cohort_id, actorId, order: 'id:asc' },
  };
  const cursor = decodeListCursorId(query.after, binding);
  const rows = await prisma.attendance_sessions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      cohort_id: query.cohort_id,
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    select: CONFIGURED_SESSION_SELECT,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  return pageOf(rows.map(toConfiguredSessionView), limit, (v) =>
    encodeListCursor(v.id, binding),
  );
}

/** Roster of one session with each learner's current mark, cursor-paginated. */
export async function listSessionRoster(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  authority: AttendanceReadAuthority,
  sessionId: string,
  query: ConfiguredRosterQueryDto,
): Promise<CursorPage<{ learner_id: string; status: string }>> {
  const row = await readScopedSession(
    prisma,
    actorId,
    tenantId,
    authority,
    sessionId,
  );
  const limit = Math.min(Math.max(query.limit ?? 50, 1), 100);
  const binding: ListCursorBinding & { keyKind: 'id' } = {
    endpoint: 'GET /attendance/configured-sessions/:id/roster',
    keyKind: 'id',
    tenantId,
    schoolIds: [row.organization_id],
    filter: { sessionId, actorId, order: 'learner_id:asc' },
  };
  const cursor = decodeListCursorId(query.after, binding);
  const marks = await prisma.attendance_session_marks.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: row.organization_id,
      session_id: row.id,
      ...(cursor ? { learner_id: { gt: cursor } } : {}),
    },
    select: { learner_id: true, status: true },
    orderBy: { learner_id: 'asc' },
    take: limit + 1,
  });
  const page = pageOf(
    marks.map((m) => ({ learner_id: m.learner_id, status: m.status })),
    limit,
    (m) => encodeListCursor(m.learner_id, binding),
  );
  // The current status is the latest accepted correction; the committed mark stays history.
  return {
    ...page,
    data: await overlayCorrectedStatuses(
      prisma,
      tenantId,
      row.organization_id,
      row.id,
      page.data,
    ),
  };
}
