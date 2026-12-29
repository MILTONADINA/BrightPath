import { ForbiddenException } from '@nestjs/common';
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
 * FR-032: whether the caller's normal read admits this server record. A sync
 * conflict carries either an attendance register (admitted by its class before
 * any conflict answer) or a grade; anything that is not a register is asked as
 * a grade, so an unknown shape is withheld.
 */
async function mayRead(
  record: Row,
  reader: () => ConflictReader,
): Promise<boolean> {
  if ('class_id' in record && !('assessment_id' in record)) return true;
  const { prisma, tenantId, userId, roles } = reader();
  if (typeof record.id !== 'string') return false;
  try {
    const scope = await gradeReadScopeWhere(prisma, tenantId, {
      userId,
      roles,
    });
    const found = await prisma.grades.findFirst({
      // The grade list also hides a deleted grade and a withdrawn learner's.
      where: {
        AND: [scope, { id: record.id, tenant_id: tenantId }],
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

/** A conflict read or resolution result: each retained server version. */
export async function redactConflictBody(
  body: unknown,
  reader: () => ConflictReader,
): Promise<unknown> {
  if (!isRow(body) || !('server_version' in body)) return body;
  const safe: Row = { ...body };
  if (await withheld(body.server_version, reader)) safe.server_version = null;
  if (Array.isArray(body.resolutions)) {
    const resolutions: unknown[] = [];
    for (const entry of body.resolutions) {
      resolutions.push(await redactConflictBody(entry, reader));
    }
    safe.resolutions = resolutions;
  }
  return safe;
}
