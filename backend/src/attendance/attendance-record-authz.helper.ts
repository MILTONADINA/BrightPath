import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireActorId } from '../common/require-actor-id';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';
import { assertAttendanceLeaf } from './attendance-leaf-scope.helper';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';

/**
 * Tenant + object-level authorization for MUTATING/DELETING an attendance record
 * (PATCH/DELETE /attendance/records/:id). The record must be in the caller's
 * tenant (404 otherwise), and a plain teacher may only mutate a record for a
 * class ASSIGNED to them — the same assertCanMarkClass gate the online mark path
 * enforces. Without this a teacher could erase (hard delete) or falsify ANOTHER
 * class's official attendance tenant-wide. Privileged roles bypass the class check.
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
  const record = await prisma.attendance_records.findFirst({
    where: { id, tenant_id: tenantId },
    select: { id: true, class_id: true, organization_id: true },
  });
  if (!record) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Attendance record not found or access denied',
      { recordId: id },
    );
  }
  const authorized = await resolveAuthorizedAttendanceClassOrganization(
    prisma,
    requireActorId(userId),
    record.class_id ?? '',
    tenantId,
    roles,
  );
  assertAttendanceLeaf(authorized, record.organization_id);
  return record.organization_id;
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
