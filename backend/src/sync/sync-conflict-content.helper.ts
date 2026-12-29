import { ForbiddenException } from '@nestjs/common';
import { attendanceRecordReadWhere } from '../attendance/attendance-read-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { gradeReadScopeWhere } from '../grades/grades-read-authorization.helper';
import type { PrismaService } from '../prisma/prisma.service';

export interface ConflictReader {
  prisma: PrismaService;
  tenantId: string;
  userId: string;
  roles?: string[];
}

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * FR-032: the one read rule. Whether the caller's normal read admits this
 * server record. A sync conflict carries either an attendance register or a
 * grade; anything that is not a register is asked as a grade, so an unknown
 * shape is withheld. A conflict id is not read authority: the conflict routes
 * admit by operation role and school only, so both kinds are asked here.
 */
async function mayRead(
  record: Row,
  reader: () => ConflictReader,
): Promise<boolean> {
  const { prisma, tenantId, userId, roles } = reader();
  if (typeof record.id !== 'string') return false;
  const own = { id: record.id, tenant_id: tenantId };
  const select = { id: true };
  if ('class_id' in record && !('assessment_id' in record)) {
    const scope = await attendanceRecordReadWhere(
      prisma,
      tenantId,
      userId,
      roles,
    );
    const where = { AND: [scope, own] };
    return (
      (await prisma.attendance_records.findFirst({ where, select })) !== null
    );
  }
  try {
    const scope = await gradeReadScopeWhere(prisma, tenantId, {
      userId,
      roles,
    });
    const found = await prisma.grades.findFirst({
      // The grade list also hides a deleted grade and a withdrawn learner's.
      where: {
        AND: [scope, own],
        deleted_at: null,
        students: { deleted_at: null },
      },
      select: { id: true },
    });
    return found !== null;
  } catch (error) {
    if (error instanceof ForbiddenException) return false;
    throw error;
  }
}

async function withheld(
  value: unknown,
  reader: () => ConflictReader,
): Promise<boolean> {
  return isRow(value) && !(await mayRead(value, reader));
}

/** A 409 keeps its code and ids; an unreadable record is taken out of it. */
export async function redactConflictError(
  error: unknown,
  reader: () => ConflictReader,
): Promise<unknown> {
  if (!(error instanceof DomainException) || !error.details) return error;
  const { server_record, ...details } = error.details;
  const dropRecord = await withheld(server_record, reader);
  const dropVersion = await withheld(details.server_version, reader);
  if (!dropRecord && !dropVersion) return error;
  return new DomainException(error.code, error.message, {
    ...details,
    ...(server_record !== undefined && !dropRecord ? { server_record } : {}),
    ...(dropVersion ? { server_version: null } : {}),
  });
}

/**
 * A conflict read or resolution result: each retained version. A caller the
 * read rule does not admit, or a conflict that retains no server record to ask
 * it about, gets neither the server nor the authored content. The authored
 * version is published as a required object, so it is emptied, not removed.
 */
export async function redactConflictBody(
  body: unknown,
  reader: () => ConflictReader,
): Promise<unknown> {
  if (!isRow(body) || !('server_version' in body)) return body;
  const safe: Row = { ...body };
  const server = body.server_version;
  if (!isRow(server) || !(await mayRead(server, reader))) {
    safe.server_version = null;
    if ('authored_version' in body) safe.authored_version = {};
  }
  if (Array.isArray(body.resolutions)) {
    const resolutions: unknown[] = [];
    for (const entry of body.resolutions) {
      resolutions.push(await redactConflictBody(entry, reader));
    }
    safe.resolutions = resolutions;
  }
  return safe;
}
