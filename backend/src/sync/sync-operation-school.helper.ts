import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { assignedCaptureSchool } from '../attendance/attendance-class-ownership.helper';
import { ATTENDANCE_WRITE_ROLES } from '../attendance/attendance-access';
import {
  ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
  scopeCoversRecordOrganization,
} from '../common/organization-scope.helper';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { GRADE_WRITE_ROLES } from '../grades/grades-access';
import { organizationFromSection } from '../grades/grades-write-organization.guard';
import { SyncableTable } from './sync-helper.service';
import { SyncOperationDescriptor } from './sync-operation-catalogue';
import { DELETE_ROLE_MAP } from './sync-delete-authz.service';
import { UPSERT_ROLE_MAP } from './sync-upsert-authz';

/** Roles whose own role rows authorize each operation (the domain write gate). */
function operationScopeRoles(d: SyncOperationDescriptor): readonly string[] {
  if (d.action === 'delete') return DELETE_ROLE_MAP[d.table];
  if (d.table === 'grades') return GRADE_WRITE_ROLES;
  return UPSERT_ROLE_MAP[d.table] ?? ATTENDANCE_WRITE_ROLES;
}

/**
 * The schools the actor holds authority in for THIS operation (ADR-006),
 * from the staff grant and class assignment for grant-only capture, otherwise
 * from role rows. Check before returning a stored replay or version.
 */
export async function resolveOperationScope(
  db: JoinableDbClient,
  tenantId: string,
  userId: string,
  descriptor: SyncOperationDescriptor,
  captureSchool?: string,
  classId?: unknown,
): Promise<ActorOrganizationScope> {
  if (captureSchool) {
    if (
      descriptor.table !== 'attendance_records' ||
      descriptor.action !== 'upsert' ||
      typeof classId !== 'string' ||
      !isUUID(classId)
    )
      throw new ForbiddenException();
    await assignedCaptureSchool(db, userId, classId, tenantId, captureSchool);
    return { tenantWide: false, organizationIds: [captureSchool] };
  }
  return resolveActorCapabilityOrganizationScope(
    db,
    tenantId,
    userId,
    operationScopeRoles(descriptor),
  );
}

/** A section's school: its class's, else (no class) its programme's. */
const SECTION_SCHOOL = {
  classes: { select: { organization_id: true } },
  programs: { select: { organization_id: true } },
} as const;

/** Leaf school of an existing record; null when the table has no school column. */
async function readRecordSchool(
  db: JoinableDbClient,
  table: SyncableTable,
  id: string,
  tenantId: string,
): Promise<{ found: boolean; organizationId: string | null }> {
  const where = { id, tenant_id: tenantId };
  switch (table) {
    case 'attendance_records': {
      const row = await db.attendance_records.findFirst({
        where,
        select: { classes: { select: { organization_id: true } } },
      });
      return {
        found: row !== null,
        organizationId: row?.classes?.organization_id ?? null,
      };
    }
    case 'grades': {
      const row = await db.grades.findFirst({
        where,
        select: {
          organization_id: true,
          class_sections: { select: SECTION_SCHOOL },
        },
      });
      return {
        found: row !== null,
        organizationId:
          row?.organization_id ?? organizationFromSection(row?.class_sections),
      };
    }
    case 'students':
    case 'classes': {
      const select = { organization_id: true } as const;
      const row =
        table === 'students'
          ? await db.students.findFirst({ where, select })
          : await db.classes.findFirst({ where, select });
      return {
        found: row !== null,
        organizationId: row?.organization_id ?? null,
      };
    }
    case 'security_rounds': {
      // security_rounds has no school column: tenant-scoped record (spec gap).
      const row = await db.security_rounds.findFirst({
        where,
        select: { id: true },
      });
      return { found: row !== null, organizationId: null };
    }
  }
}

/**
 * Leaf school a NEW record would belong to, read from the parent the payload
 * references inside the caller's tenant (never trusted from the client).
 */
async function readNewRecordSchool(
  db: JoinableDbClient,
  table: SyncableTable,
  payload: Record<string, unknown>,
  tenantId: string,
): Promise<string | null> {
  const ref = (key: string): string | null =>
    typeof payload[key] === 'string' ? payload[key] : null;
  if (table === 'attendance_records') {
    const id = ref('class_id');
    const row = id
      ? await db.classes.findFirst({
          where: { id, tenant_id: tenantId },
          select: { organization_id: true },
        })
      : null;
    return row?.organization_id ?? null;
  }
  if (table === 'grades') {
    const id = ref('class_section_id');
    const row = id
      ? await db.class_sections.findFirst({
          where: { id, tenant_id: tenantId },
          select: SECTION_SCHOOL,
        })
      : null;
    return organizationFromSection(row);
  }
  return null;
}

/**
 * Resolves the leaf school the operation targets and refuses it unless the
 * actor's scope covers it. A record in another school answers the identical 404
 * as a missing record (no 403/409 oracle). Returns the school and whether the
 * record already exists, so the caller can decide create versus update.
 */
export async function assertOperationTargetInScope(
  db: JoinableDbClient,
  table: SyncableTable,
  recordId: string,
  payload: Record<string, unknown>,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<{ exists: boolean; organizationId: string | null }> {
  const existing = await readRecordSchool(db, table, recordId, tenantId);
  const organizationId = existing.found
    ? existing.organizationId
    : await readNewRecordSchool(db, table, payload, tenantId);
  if (!scopeCoversRecordOrganization(scope, organizationId)) {
    throw new NotFoundException('Record not found');
  }
  return { exists: existing.found, organizationId };
}

/**
 * The school a retained conflict is filed under, so only that school reads or
 * resolves it: the target record's leaf school, a new record's parent's school,
 * and for a security round (no school column) the school of the round's officer.
 */
export async function readConflictSchool(
  db: JoinableDbClient,
  table: SyncableTable,
  recordId: string,
  payload: Record<string, unknown>,
  tenantId: string,
  userId: string,
): Promise<string | null> {
  if (table === 'security_rounds') {
    const round = await db.security_rounds.findFirst({
      where: { id: recordId, tenant_id: tenantId },
      select: { officer_id: true, organization_id: true },
    });
    if (round?.organization_id) return round.organization_id;
    const officer = await db.profiles.findFirst({
      where: { id: round?.officer_id ?? userId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    return officer?.organization_id ?? null;
  }
  const existing = await readRecordSchool(db, table, recordId, tenantId);
  return existing.found
    ? existing.organizationId
    : readNewRecordSchool(db, table, payload, tenantId);
}
