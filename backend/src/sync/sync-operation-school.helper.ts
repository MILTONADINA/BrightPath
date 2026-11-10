import { NotFoundException } from '@nestjs/common';
import { ATTENDANCE_WRITE_ROLES } from '../attendance/attendance-access';
import {
  ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
  scopeCoversRecordOrganization,
} from '../common/organization-scope.helper';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { GRADE_WRITE_ROLES } from '../grades/grades-access';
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
 * derived from the actor's own role rows. No authorizing role row → 403, which
 * runs before any record is read (no base-version or existence oracle).
 */
export function resolveOperationScope(
  db: JoinableDbClient,
  tenantId: string,
  userId: string,
  descriptor: SyncOperationDescriptor,
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    db,
    tenantId,
    userId,
    operationScopeRoles(descriptor),
  );
}

/** Leaf school of an existing record; null when the table has no school column. */
export async function readRecordSchool(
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
          class_sections: {
            select: { classes: { select: { organization_id: true } } },
          },
        },
      });
      return {
        found: row !== null,
        organizationId: row?.class_sections?.classes?.organization_id ?? null,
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
    case 'clinic_visits': {
      const visit = await db.clinic_visits.findFirst({
        where,
        select: { student_id: true },
      });
      if (!visit) return { found: false, organizationId: null };
      const student = await db.students.findFirst({
        where: { id: visit.student_id, tenant_id: tenantId },
        select: { organization_id: true },
      });
      return { found: true, organizationId: student?.organization_id ?? null };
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
export async function readNewRecordSchool(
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
          select: { classes: { select: { organization_id: true } } },
        })
      : null;
    return row?.classes?.organization_id ?? null;
  }
  if (table === 'clinic_visits') {
    const id = ref('student_id');
    const row = id
      ? await db.students.findFirst({
          where: { id, tenant_id: tenantId },
          select: { organization_id: true },
        })
      : null;
    return row?.organization_id ?? null;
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
