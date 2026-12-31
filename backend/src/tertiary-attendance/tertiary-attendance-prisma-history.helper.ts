import { Prisma, type PrismaClient } from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  SESSION_STATES,
  type SessionState,
  type SessionVersion,
} from './tertiary-attendance-lifecycle.helper';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import {
  TERTIARY_HISTORY_VERSION_CEILING,
  wholeOrRefuse,
} from './tertiary-attendance-ceiling.helper';
import { isAssignedLecturer } from './tertiary-attendance-prisma-access.helper';
import { notAssignedLecturer } from './tertiary-attendance-lecturer.helper';

type StoredVersion = Pick<
  Prisma.course_session_versionsGetPayload<Record<string, never>>,
  | 'session_id'
  | 'version'
  | 'state'
  | 'supersedes_version'
  | 'changed_by'
  | 'reason'
  | 'changed_at'
>;

/** Minimal transaction surface, also implemented by the real Prisma client. */
export interface AttendanceHistoryTransaction {
  $executeRaw(query: Prisma.Sql): Promise<number>;
  $queryRaw: Prisma.TransactionClient['$queryRaw'];
  course_sessions: {
    findFirst(
      args: Prisma.course_sessionsFindFirstArgs,
    ): Promise<{ id: string } | null>;
    updateMany(
      args: Prisma.course_sessionsUpdateManyArgs,
    ): Promise<{ count: number }>;
  };
  course_session_versions: {
    findMany(
      args: Prisma.course_session_versionsFindManyArgs,
    ): Promise<StoredVersion[]>;
    findFirst(
      args: Prisma.course_session_versionsFindFirstArgs,
    ): Promise<StoredVersion | null>;
    create(
      args: Prisma.course_session_versionsCreateArgs,
    ): Promise<StoredVersion>;
  };
  audit_logs: PrismaClient['audit_logs'];
}

export interface AttendanceHistoryDatabase extends AttendanceHistoryTransaction {
  $transaction<T>(
    run: (tx: AttendanceHistoryTransaction) => Promise<T>,
    options: { isolationLevel: 'ReadCommitted' },
  ): Promise<T>;
}

function conflict(): never {
  throw new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    'Version conflict: reload and re-apply',
  );
}

function isState(value: string): value is SessionState {
  return SESSION_STATES.some((state) => state === value);
}

function project(row: StoredVersion): SessionVersion {
  if (!isState(row.state)) conflict();
  return {
    sessionId: row.session_id,
    version: row.version,
    state: row.state,
    supersedesVersion: row.supersedes_version,
    changedBy: row.changed_by,
    reason: row.reason,
    changedAtIso: row.changed_at.toISOString(),
  };
}

function replay(
  row: StoredVersion | null,
  next: SessionVersion,
): SessionVersion {
  if (
    !row ||
    row.session_id !== next.sessionId ||
    row.version !== next.version ||
    row.state !== next.state ||
    row.supersedes_version !== next.supersedesVersion ||
    row.changed_by !== next.changedBy ||
    row.reason !== next.reason ||
    row.changed_at.getTime() !== Date.parse(next.changedAtIso)
  )
    conflict();
  return project(row);
}

/**
 * Persistence component for the existing port's lifecycle methods. It does not
 * grant capabilities or choose transitions; the calling service supplies its
 * policy-validated successor. Not a complete store and deliberately not bound.
 */
export class PrismaTertiaryAttendanceHistory implements Pick<
  TertiaryAttendanceStore,
  'sessionHistory' | 'appendSessionVersion'
> {
  constructor(private readonly db: AttendanceHistoryDatabase) {}

  async sessionHistory(
    scope: TertiaryAttendanceScope,
    sessionId: string,
  ): Promise<SessionVersion[]> {
    const rows = await this.db.course_session_versions.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        session_id: sessionId,
      },
      orderBy: { version: 'asc' },
      take: TERTIARY_HISTORY_VERSION_CEILING + 1,
    });
    return wholeOrRefuse(rows, TERTIARY_HISTORY_VERSION_CEILING).map(project);
  }

  async appendSessionVersion(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    next: SessionVersion,
    expectedPriorVersion: number,
  ): Promise<SessionVersion> {
    if (
      next.sessionId !== sessionId ||
      !Number.isSafeInteger(expectedPriorVersion) ||
      expectedPriorVersion < 1 ||
      next.version !== expectedPriorVersion + 1 ||
      next.supersedesVersion !== expectedPriorVersion ||
      !next.reason?.trim() ||
      !next.changedBy.trim() ||
      !isState(next.state) ||
      !Number.isFinite(Date.parse(next.changedAtIso))
    )
      conflict();
    return this.db.$transaction(
      async (tx) => {
        // The pg adapter serializes Date parameters without an offset. Bind the
        // transaction timezone explicitly so the server cannot reinterpret UTC
        // instants in a host/provider session timezone.
        await tx.$executeRaw(Prisma.sql`SET LOCAL TIME ZONE 'UTC'`);
        const where = {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          id: sessionId,
        };
        if (
          !(await tx.course_sessions.findFirst({ where, select: { id: true } }))
        ) {
          throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
        }
        // Rechecked here, before a write or a replayed result.
        if (
          !(await isAssignedLecturer(
            tx,
            scope,
            sessionId,
            next.changedBy,
            true,
          ))
        )
          throw notAssignedLecturer();
        const versionWhere = {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          session_id: sessionId,
          version: next.version,
        };
        const existing = await tx.course_session_versions.findFirst({
          where: versionWhere,
        });
        if (existing) return replay(existing, next);
        const changed = await tx.course_sessions.updateMany({
          where: { ...where, lifecycle_version: expectedPriorVersion },
          data: { lifecycle_version: next.version },
        });
        // READ COMMITTED re-reads the winner after a competing CAS releases the
        // session row. Identical concurrent requests return its original result.
        if (changed.count !== 1) {
          return replay(
            await tx.course_session_versions.findFirst({ where: versionWhere }),
            next,
          );
        }
        const row = await tx.course_session_versions.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            session_id: sessionId,
            version: next.version,
            state: next.state,
            supersedes_version: next.supersedesVersion,
            changed_by: next.changedBy,
            reason: next.reason,
            changed_at: new Date(next.changedAtIso),
          },
        });
        await auditTertiary(
          tx,
          { ...scope, userId: next.changedBy },
          'tertiary_attendance.session.corrected',
          'course_sessions',
          sessionId,
          {
            session_id: sessionId,
            version: next.version,
            supersedes_version: expectedPriorVersion,
          },
        );
        return project(row);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
