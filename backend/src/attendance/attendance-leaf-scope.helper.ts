import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';

/**
 * FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): the school leaf of the
 * legacy attendance tables (attendance_records, attendance_entries).
 *
 * Both rows carry `organization_id` since
 * 20261126130000_feature01_fr016_attendance_leaf_scope.sql. The backend runs
 * as service_role and bypasses RLS, so tenant_id AND organization_id in every
 * Prisma predicate is the isolation boundary. A register is the scope root:
 * its leaf is its class's school, an entry's leaf is its register's leaf.
 *
 * Only the ONE resolving lookup of a register (by id or by its class) is keyed
 * on tenant + id; it never accepts a NULL leaf (an ambiguous backfill row is
 * not reachable, NULL is never a wildcard). Every later read and write carries
 * the resolved leaf.
 */
export const ATTENDANCE_LEAF_MISMATCH =
  'Attendance register belongs to a different school';

type LeafReader = Pick<Prisma.TransactionClient, 'attendance_records'>;
type ClassReader = Pick<Prisma.TransactionClient, 'classes'>;

/** Prisma predicate for one leaf; spread into attendance_records / _entries. */
export function attendanceLeafWhere(tenantId: string, organizationId: string) {
  return { tenant_id: tenantId, organization_id: organizationId };
}

/** A resolved leaf must equal the authorized school; otherwise refuse. */
export function assertAttendanceLeaf(
  expected: string | null | undefined,
  actual: string | null | undefined,
): asserts actual is string {
  if (!expected || !actual || expected !== actual) {
    throw new ForbiddenException(ATTENDANCE_LEAF_MISMATCH);
  }
}

/** The school leaf of a class inside the tenant (the register's leaf). */
export async function requireAttendanceClassLeaf(
  db: ClassReader,
  tenantId: string,
  classId: string,
): Promise<string> {
  const row = await db.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!row) throw new NotFoundException('Attendance class not found');
  return row.organization_id;
}

/**
 * Authorize marking a class and return its school leaf (the leaf a new
 * register is stamped with). The authorization itself is unchanged
 * (assertCanMarkClass semantics); the returned leaf is server-derived.
 */
export async function resolveMarkableClassLeaf(
  db: Prisma.TransactionClient,
  userId: string,
  classId: string,
  tenantId: string,
  roles?: string[],
): Promise<string> {
  const authorized = await resolveAuthorizedAttendanceClassOrganization(
    db,
    userId,
    classId,
    tenantId,
    roles,
  );
  return authorized ?? requireAttendanceClassLeaf(db, tenantId, classId);
}

/**
 * The leaf of every referenced register, keyed by register id. A register that
 * is missing, foreign, outside `expectedOrganizationId` (when the caller has
 * already resolved the school) or has an unresolved (NULL) leaf is absent from
 * the map; callers refuse it before any entry write.
 */
export async function resolveAttendanceRecordLeaves(
  db: LeafReader,
  tenantId: string,
  recordIds: readonly string[],
  expectedOrganizationId?: string,
): Promise<Map<string, { organizationId: string; status: string }>> {
  const ids = [...new Set(recordIds)];
  if (ids.length === 0) return new Map();
  const rows = await db.attendance_records.findMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      organization_id: expectedOrganizationId ?? { not: null },
    },
    select: { id: true, organization_id: true, status: true },
    take: ids.length,
  });
  const leaves = new Map<string, { organizationId: string; status: string }>();
  for (const row of rows) {
    if (row.organization_id) {
      leaves.set(row.id, {
        organizationId: row.organization_id,
        status: row.status,
      });
    }
  }
  return leaves;
}

/** Every referenced register resolved, or the whole write is refused. */
export async function requireAttendanceRecordLeaves(
  db: LeafReader,
  tenantId: string,
  recordIds: readonly string[],
  expectedOrganizationId?: string,
) {
  const leaves = await resolveAttendanceRecordLeaves(
    db,
    tenantId,
    recordIds,
    expectedOrganizationId,
  );
  for (const id of new Set(recordIds)) {
    if (!leaves.has(id)) {
      throw new NotFoundException('Attendance register not found');
    }
  }
  return leaves;
}

/**
 * The leaf of one resolved register. Throws rather than return undefined:
 * Prisma reads an undefined filter value as "no filter", which would silently
 * drop the leaf predicate.
 */
export function leafFor(
  leaves: Map<string, { organizationId: string }>,
  recordId: string,
): string {
  const leaf = leaves.get(recordId);
  if (!leaf) throw new NotFoundException('Attendance register not found');
  return leaf.organizationId;
}

/** The distinct leaves of a resolved register map, for `organization_id: { in }`. */
export function distinctLeaves(
  leaves: Map<string, { organizationId: string }>,
): string[] {
  return [...new Set([...leaves.values()].map((l) => l.organizationId))];
}
