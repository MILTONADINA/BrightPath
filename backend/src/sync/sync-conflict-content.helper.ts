import { ForbiddenException } from '@nestjs/common';
import { findAttendanceRecord } from '../attendance/attendance-record-read.helper';
import { ATTENDANCE_WRITE_ROLES } from '../attendance/attendance-access';
import { AppRole } from '../auth/app-roles';
import { authorizeRoleRows } from '../auth/authorization-snapshot.helper';
import { DomainException } from '../common/errors/domain.exception';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { isLearnerOnly } from '../grades/grades-learner-visibility.helper';
import { GRADE_LIST_ROLES } from '../grades/grades-read.roles';
import { GradesReadsService } from '../grades/grades-reads.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { SyncableTable } from './sync-helper.service';

export interface ConflictReader {
  prisma: PrismaService;
  tenantId: string;
  userId: string;
}

type Row = Record<string, unknown>;

type NormalRead = (reader: ConflictReader, id: string) => Promise<unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The roles the normal route's `@Roles(...)` admits this caller with. */
async function routeRoles(
  { prisma, tenantId, userId }: ConflictReader,
  required: readonly AppRole[],
): Promise<AppRole[]> {
  const rows = await resolveActorRoleRows(prisma, tenantId, userId);
  return authorizeRoleRows(rows, required).authorizedRoles;
}

/** A table whose normal read admits no caller through a sync conflict. */
const NO_ROW: NormalRead = () => Promise.resolve(null);

/**
 * Feature 57 FR-032: the normal read of one row of every syncable table, with
 * the same route roles, predicate and projection. A new syncable table does not
 * compile until it names one here.
 */
const NORMAL_READS: Record<SyncableTable, NormalRead> = {
  // GET /attendance/records/:id
  attendance_records: async (reader, id) => {
    const roles = await routeRoles(reader, ATTENDANCE_WRITE_ROLES);
    // No role is a refusal here: the read scope takes "none" as "all held".
    if (!roles.length) return null;
    const { prisma, tenantId, userId } = reader;
    return findAttendanceRecord(prisma, id, tenantId, userId, roles);
  },
  // GET /grades, narrowed to one row. Learner sessions are refused there.
  grades: async (reader, id) => {
    const roles = await routeRoles(reader, GRADE_LIST_ROLES);
    if (!roles.length || isLearnerOnly(roles)) return null;
    const { data } = await new GradesReadsService(reader.prisma).findAll(
      reader.tenantId,
      { gradeId: id, limit: 1 },
      { userId: reader.userId, roles },
    );
    return data[0] ?? null;
  },
  // GET /security-ops/rounds needs a capability no grant source is bound for.
  security_rounds: NO_ROW,
  // Not in the offline operation catalogue: no conflict carries their content.
  students: NO_ROW,
  classes: NO_ROW,
};

/**
 * The ONE way a server row enters a conflict answer: the current row as the
 * table's normal read gives it to this caller, else null. An unknown table or
 * an id that is not a string is null.
 */
export async function readConflictRowAsCaller(
  table: SyncableTable | null,
  id: unknown,
  reader: ConflictReader,
): Promise<Row | null> {
  if (!table || typeof id !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(NORMAL_READS, table)) return null;
  try {
    const row = await NORMAL_READS[table](reader, id);
    return isRow(row) ? row : null;
  } catch (error) {
    if (error instanceof ForbiddenException) return null;
    throw error;
  }
}

/** Replaces one stored server row by what this caller's normal read gives. */
export interface ConflictSource {
  table: () => Promise<SyncableTable | null>;
  reader: () => ConflictReader;
}

function asCaller(value: unknown, source: ConflictSource) {
  if (!isRow(value)) return Promise.resolve(null);
  return source
    .table()
    .then((table) => readConflictRowAsCaller(table, value.id, source.reader()));
}

/** A 409 keeps its code and ids; its server row is the caller's own read. */
export async function redactConflictError(
  error: unknown,
  source: ConflictSource,
): Promise<unknown> {
  if (!(error instanceof DomainException) || !error.details) return error;
  const { server_record, ...details } = error.details;
  if (!isRow(server_record) && !isRow(details.server_version)) return error;
  const record = await asCaller(server_record, source);
  const version = await asCaller(details.server_version, source);
  return new DomainException(error.code, error.message, {
    ...details,
    ...(record ? { server_record: record } : {}),
    ...('server_version' in details ? { server_version: version } : {}),
  });
}

/**
 * A conflict read or resolution result: each retained version. A caller the
 * normal read does not admit, or a conflict that retains no server record to
 * ask about, gets neither the server nor the authored content. The authored
 * version is published as a required object, so it is emptied, not removed.
 */
export async function redactConflictBody(
  body: unknown,
  source: ConflictSource,
): Promise<unknown> {
  if (!isRow(body) || !('server_version' in body)) return body;
  const safe: Row = { ...body };
  safe.server_version = await asCaller(body.server_version, source);
  if (safe.server_version === null && 'authored_version' in body) {
    safe.authored_version = {};
  }
  if (Array.isArray(body.resolutions)) {
    const resolutions: unknown[] = [];
    for (const entry of body.resolutions) {
      resolutions.push(await redactConflictBody(entry, source));
    }
    safe.resolutions = resolutions;
  }
  return safe;
}
