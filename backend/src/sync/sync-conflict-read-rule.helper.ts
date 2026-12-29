import { ForbiddenException } from '@nestjs/common';
import { attendanceRecordReadWhere } from '../attendance/attendance-read-scope.helper';
import { CLASSES_READ_ROLES } from '../classes/classes-policy.roles';
import { DomainException } from '../common/errors/domain.exception';
import {
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { gradeReadScopeWhere } from '../grades/grades-read-authorization.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertSecurityCapabilityGranted,
  type SecurityCapabilityGrantSource,
} from '../security-ops/security-operations-capability.guard';
import { assertSecurityPrincipalInScope } from '../security-ops/security-record-scope.helper';
import { STUDENT_LIST_ROLES } from '../students/students-read.roles';
import { ALLOWED_SYNC_TABLES, type SyncableTable } from './sync-helper.service';

export interface ConflictReader {
  prisma: PrismaService;
  tenantId: string;
  userId: string;
  roles?: string[];
  securityGrants?: SecurityCapabilityGrantSource;
}

/**
 * What the caller's normal read makes of one stored record. HIDDEN: inside the
 * caller's read scope, but a deleted row no normal read returns.
 */
export type RecordAccess = 'READ' | 'HIDDEN' | 'NONE';

/** The record kind, from a table name or an operation id the server knows. */
export function recordKind(value: unknown): SyncableTable | null {
  if (typeof value !== 'string') return null;
  const [name] = value.split('.');
  return ALLOWED_SYNC_TABLES.find((table) => table === name) ?? null;
}

/** The route rule of GET /security-ops/rounds (`security.round.record`). */
async function roundAccess(
  id: string,
  reader: ConflictReader,
): Promise<RecordAccess> {
  const { prisma, tenantId, userId, securityGrants } = reader;
  await assertSecurityCapabilityGranted(securityGrants, tenantId, userId, [
    'security.round.record',
  ]);
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    ['security', 'admin', 'principal'],
  );
  const round = await prisma.security_rounds.findFirst({
    where: { id, tenant_id: tenantId },
    select: { officer_id: true },
  });
  if (!round) return 'NONE';
  await assertSecurityPrincipalInScope(
    prisma,
    tenantId,
    round.officer_id,
    scope,
  );
  return 'READ';
}

/** A sync delete refusal of a student or class names only id and version. */
async function rosterAccess(
  kind: 'students' | 'classes',
  id: string,
  reader: ConflictReader,
): Promise<RecordAccess> {
  const { prisma, tenantId, userId } = reader;
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    kind === 'students' ? STUDENT_LIST_ROLES : CLASSES_READ_ROLES,
  );
  const where = { id, tenant_id: tenantId };
  const row =
    kind === 'students'
      ? await prisma.students.findFirst({
          where,
          select: { organization_id: true, deleted_at: true },
        })
      : await prisma.classes.findFirst({
          where,
          select: { organization_id: true },
        });
  if (!row || !scopeCoversOrganization(scope, row.organization_id)) {
    return 'NONE';
  }
  return 'deleted_at' in row && row.deleted_at ? 'HIDDEN' : 'READ';
}

async function gradeAccess(
  id: string,
  reader: ConflictReader,
): Promise<RecordAccess> {
  const { prisma, tenantId, userId, roles } = reader;
  const scope = await gradeReadScopeWhere(prisma, tenantId, { userId, roles });
  const own = { AND: [scope, { id, tenant_id: tenantId }] };
  const select = { id: true };
  // The grade list also hides a deleted grade and a withdrawn learner's.
  const listed = await prisma.grades.findFirst({
    where: { ...own, deleted_at: null, students: { deleted_at: null } },
    select,
  });
  if (listed) return 'READ';
  const held = await prisma.grades.findFirst({ where: own, select });
  return held ? 'HIDDEN' : 'NONE';
}

async function attendanceAccess(
  id: string,
  reader: ConflictReader,
): Promise<RecordAccess> {
  const { prisma, tenantId, userId, roles } = reader;
  const scope = await attendanceRecordReadWhere(
    prisma,
    tenantId,
    userId,
    roles,
  );
  const found = await prisma.attendance_records.findFirst({
    where: { AND: [scope, { id, tenant_id: tenantId }] },
    select: { id: true },
  });
  return found ? 'READ' : 'NONE';
}

/**
 * FR-032: the one read rule of a conflict answer. An unknown kind, a missing id
 * and a refusal by the normal read's own authority all answer NONE.
 */
export async function recordAccess(
  kind: SyncableTable | null,
  id: unknown,
  reader: ConflictReader,
): Promise<RecordAccess> {
  if (!kind || typeof id !== 'string') return 'NONE';
  try {
    switch (kind) {
      case 'attendance_records':
        return await attendanceAccess(id, reader);
      case 'grades':
        return await gradeAccess(id, reader);
      case 'security_rounds':
        return await roundAccess(id, reader);
      case 'students':
      case 'classes':
        return await rosterAccess(kind, id, reader);
    }
  } catch (error) {
    const refused =
      error instanceof ForbiddenException ||
      (error instanceof DomainException && error.getStatus() === 403);
    if (refused) return 'NONE';
    throw error;
  }
}
