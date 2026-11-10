import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { assertAttendanceClassReadable } from './attendance-read-scope.helper';
import { pageOf, type CursorPage } from './attendance-page.helper';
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

/** The caller's school, bound to the request tenant. Never taken from the body. */
export async function attendanceSchoolScope(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
): Promise<string> {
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

/** A session in the caller's tenant AND school, readable for its cohort, or 404. */
export async function readScopedSession(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roles: string[],
  sessionId: string,
): Promise<ConfiguredSessionRow> {
  const organizationId = await attendanceSchoolScope(prisma, actorId, tenantId);
  const row = await prisma.attendance_sessions.findFirst({
    where: {
      id: sessionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: CONFIGURED_SESSION_SELECT,
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_SESSION_NOT_FOUND,
      'Attendance session not found',
    );
  }
  await assertAttendanceClassReadable(
    prisma,
    tenantId,
    actorId,
    row.cohort_id,
    roles,
  );
  return row;
}

export async function listConfiguredSessions(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roles: string[],
  query: ConfiguredSessionsQueryDto,
): Promise<CursorPage<ConfiguredSessionView>> {
  const organizationId = await attendanceSchoolScope(prisma, actorId, tenantId);
  await assertAttendanceClassReadable(
    prisma,
    tenantId,
    actorId,
    query.cohort_id,
    roles,
  );
  const limit = query.limit ?? 20;
  const rows = await prisma.attendance_sessions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      cohort_id: query.cohort_id,
      ...(query.after ? { id: { gt: query.after } } : {}),
    },
    select: CONFIGURED_SESSION_SELECT,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  return pageOf(rows.map(toConfiguredSessionView), limit, (v) => v.id);
}

/** Roster of one session with each learner's current mark, cursor-paginated. */
export async function listSessionRoster(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roles: string[],
  sessionId: string,
  query: ConfiguredRosterQueryDto,
): Promise<CursorPage<{ learner_id: string; status: string }>> {
  const row = await readScopedSession(
    prisma,
    actorId,
    tenantId,
    roles,
    sessionId,
  );
  const limit = query.limit ?? 50;
  const marks = await prisma.attendance_session_marks.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: row.organization_id,
      session_id: row.id,
      ...(query.after ? { learner_id: { gt: query.after } } : {}),
    },
    select: { learner_id: true, status: true },
    orderBy: { learner_id: 'asc' },
    take: limit + 1,
  });
  return pageOf(
    marks.map((m) => ({ learner_id: m.learner_id, status: m.status })),
    limit,
    (m) => m.learner_id,
  );
}
