import { ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireActorId } from '../common/require-actor-id';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';
import { assertAttendanceLeaf } from './attendance-leaf-scope.helper';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';
import {
  ATTENDANCE_CAPTURE_CAPABILITY,
  ATTENDANCE_CAPTURE_NOT_GRANTED,
  requireAttendanceCaptureGrants,
} from './attendance-capture-grant.helper';

const logger = new Logger('authz.grant.denied');

/**
 * Tenant + object-level authorization for MUTATING/DELETING an attendance record
 * (PATCH/DELETE /attendance/records/:id). The record must be in the caller's
 * tenant, and a plain teacher may only mutate a record for a
 * class ASSIGNED to them — the same assertCanMarkClass gate the online mark path
 * enforces. Without this a teacher could erase (hard delete) or falsify ANOTHER
 * class's official attendance tenant-wide. A caller who may not mutate the
 * register (missing included) gets the one no-grant refusal (F-5).
 *
 * FR-016: the register's school leaf must equal the school the class
 * authorization resolved (resolveMutableAttendanceRecordLeaf returns it so the
 * caller's UPDATE/DELETE predicates it).
 */
export async function assertAttendanceRecordMutable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  await resolveMutableAttendanceRecordLeaf(prisma, id, tenantId, userId, roles);
}

/** The mutability gate above, returning the register's school leaf. */
export async function resolveMutableAttendanceRecordLeaf(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<string> {
  // FR-002: the capture grant before the register is read, so a caller with
  // none gets one answer for every id (direct PATCH/DELETE and sync delete).
  if (userId) await requireAttendanceCaptureGrants(prisma, userId, tenantId);
  const record = await prisma.attendance_records.findFirst({
    where: { id, tenant_id: tenantId },
    select: { id: true, class_id: true, organization_id: true },
  });
  // F-5: a grant holder who may not mutate this register (missing, another
  // tenant's, its class unresolved, a sibling school's, a class they are not
  // assigned to) gets the no-grant refusal for all of them, so the answer
  // never tells an existing register from a missing one.
  if (!record) {
    if (userId) refuseRegisterTarget();
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Attendance record not found or access denied',
      { recordId: id },
    );
  }
  let authorized: string | undefined;
  try {
    authorized = await resolveAuthorizedAttendanceClassOrganization(
      prisma,
      requireActorId(userId),
      record.class_id ?? '',
      tenantId,
      roles,
    );
  } catch (error) {
    if (error instanceof ForbiddenException) refuseRegisterTarget();
    throw error;
  }
  assertAttendanceLeaf(authorized, record.organization_id);
  return record.organization_id;
}

/** The one refusal for a register the caller may not mutate (names no id). */
function refuseRegisterTarget(): never {
  logger.warn(`denied capability=${ATTENDANCE_CAPTURE_CAPABILITY}`);
  throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
}

/**
 * Everything that must hold before an attendance record's UPDATE is written:
 * the mutability/ownership gate above, plus the tenant-calendar day bound.
 *
 * INV-VERIFY-013 (a fix addresses the class, not the instance). R119 widened
 * @IsReasonableDate from "UTC-today" to "UTC-today + 1 day" so a UTC+ tenant's
 * correct local today would stop being rejected, and moved the real bound to
 * assertNotFutureTenantDay — but wired that guard into only THREE of the four
 * write paths (bulk, single-create, session). This PATCH kept the widened DTO
 * bound and gained nothing in its place, so it began ACCEPTING a school day
 * that had not happened: a day it rejected before the widening, and that the
 * sibling POST on the same table still rejects. Two write paths disagreeing
 * about what a legal attendance day is, is worse than either bound alone.
 *
 * The bound lives here rather than inside assertAttendanceRecordMutable
 * because that helper also guards DELETE and the sync delete path, neither of
 * which carries a date.
 */
export async function resolveUpdatableAttendanceRecordLeaf(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: { date?: string },
  userId?: string,
  roles?: string[],
): Promise<string> {
  const organizationId = await resolveMutableAttendanceRecordLeaf(
    prisma,
    id,
    tenantId,
    userId,
    roles,
  );
  if (data.date !== undefined) {
    await assertNotFutureTenantDay(prisma, tenantId, new Date(data.date));
  }
  return organizationId;
}

/** assertion-only form of resolveUpdatableAttendanceRecordLeaf. */
export async function assertAttendanceRecordUpdatable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: { date?: string },
  userId?: string,
  roles?: string[],
): Promise<void> {
  await resolveUpdatableAttendanceRecordLeaf(
    prisma,
    id,
    tenantId,
    data,
    userId,
    roles,
  );
}
