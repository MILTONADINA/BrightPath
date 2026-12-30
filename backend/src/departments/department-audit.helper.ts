import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  departmentScopeWhere,
  type DepartmentLeafScope,
} from './department-scope.helper';

/**
 * Feature 13 FR-002 audit facts (BP-AUDIT-WRITE-001). `department.created`,
 * `department.updated` and `department.deleted` are written on the SAME
 * transaction client as the department write, so the fact and the effect
 * commit or roll back together. `department.access.denied` records a guard
 * denial. Every fact carries ids and field names only: never a department
 * name, a budget figure, a staff name or a request payload.
 */
export const DEPARTMENT_AUDIT_ACTION = {
  created: 'department.created',
  updated: 'department.updated',
  deleted: 'department.deleted',
  denied: 'department.access.denied',
} as const;

export type DepartmentWriteAction =
  | typeof DEPARTMENT_AUDIT_ACTION.created
  | typeof DEPARTMENT_AUDIT_ACTION.updated
  | typeof DEPARTMENT_AUDIT_ACTION.deleted;

export const DEPARTMENT_AUDIT_RESOURCE = 'department';

type DepartmentAuditTx = Pick<
  Prisma.TransactionClient,
  'audit_logs' | 'schools'
>;

export interface DepartmentAuditFact {
  action: DepartmentWriteAction;
  departmentId: string;
  /** The ADR-006 leaf of the department row. */
  organizationId: string | null;
  /** Names of the columns a write touched; never their values. */
  changedFields?: readonly string[];
}

interface AuditedDepartmentRow {
  id: string;
  organization_id: string | null;
}

/**
 * Write the audit facts of one department mutation on `tx`. `audit_logs.school_id`
 * stores a `schools.id`, so the leaf `organization_id` is mapped to its school
 * inside the same tenant (`schools.organization_id` is unique) and is also kept
 * in `changes`.
 */
export async function writeDepartmentAudit(
  tx: DepartmentAuditTx,
  scope: DepartmentLeafScope,
  facts: readonly DepartmentAuditFact[],
): Promise<void> {
  if (facts.length === 0) return;
  const leaves = [
    ...new Set(
      facts.flatMap((f) => (f.organizationId ? [f.organizationId] : [])),
    ),
  ];
  const schools = leaves.length
    ? await tx.schools.findMany({
        // Bounded by the distinct leaves of this one mutation.
        where: { tenant_id: scope.tenantId, organization_id: { in: leaves } },
        select: { id: true, organization_id: true },
        take: leaves.length,
      })
    : [];
  const schoolByLeaf = new Map(schools.map((s) => [s.organization_id, s.id]));
  await tx.audit_logs.createMany({
    data: facts.map((fact) => ({
      tenant_id: scope.tenantId,
      user_id: scope.actorUserId ?? null,
      action: fact.action,
      resource_type: DEPARTMENT_AUDIT_RESOURCE,
      resource_id: fact.departmentId,
      school_id: fact.organizationId
        ? (schoolByLeaf.get(fact.organizationId) ?? null)
        : null,
      changes: {
        organization_id: fact.organizationId,
        ...(fact.changedFields && { changed_fields: [...fact.changedFields] }),
      },
      status: 'success',
    })),
  });
}

/** Run one department write and its audit fact in a single transaction. */
export function auditedDepartmentWrite<Row extends AuditedDepartmentRow>(
  prisma: PrismaService,
  scope: DepartmentLeafScope,
  action: DepartmentWriteAction,
  write: (tx: Prisma.TransactionClient) => Promise<Row>,
  changedFields?: readonly string[],
): Promise<Row> {
  return prisma.$transaction(async (tx) => {
    const row = await write(tx);
    await writeDepartmentAudit(tx, scope, [
      {
        action,
        departmentId: row.id,
        organizationId: row.organization_id,
        changedFields,
      },
    ]);
    return row;
  });
}

/**
 * Bulk create (presets wizard) with one `department.created` fact per row that
 * was really inserted. Rows skipped as duplicates produce no fact.
 */
export function bulkCreateDepartmentsAudited(
  prisma: PrismaService,
  scope: DepartmentLeafScope,
  data: Prisma.departmentsCreateManyInput[],
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const created = await tx.departments.createManyAndReturn({
      data,
      skipDuplicates: true,
      // Narrow projection: an unprojected RETURNING names unapplied columns.
      select: { id: true, organization_id: true },
    });
    await writeDepartmentAudit(
      tx,
      scope,
      created.map((row) => ({
        action: DEPARTMENT_AUDIT_ACTION.created,
        departmentId: row.id,
        organizationId: row.organization_id,
      })),
    );
    return created.length;
  });
}

/**
 * Delete inside the caller's locked transaction and write `department.deleted`
 * only when a row was really removed.
 */
export async function deleteDepartmentAudited(
  tx: Prisma.TransactionClient,
  id: string,
  scope: DepartmentLeafScope,
): Promise<Prisma.BatchPayload> {
  const where = { id, ...departmentScopeWhere(scope) };
  const row = await tx.departments.findFirst({
    where,
    select: { organization_id: true },
  });
  const result = await tx.departments.deleteMany({ where });
  if (result.count > 0) {
    await writeDepartmentAudit(tx, scope, [
      {
        action: DEPARTMENT_AUDIT_ACTION.deleted,
        departmentId: id,
        organizationId: row?.organization_id ?? null,
      },
    ]);
  }
  return result;
}

/** Names of the DTO fields a caller supplied; values are never returned. */
export function suppliedFieldNames(data: object): string[] {
  return Object.entries(data)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key)
    .sort();
}

export type DepartmentDenialReason =
  'CAPABILITY_MISSING' | 'RELEASE_OPERATION_DISABLED';

const denialLogger = new Logger('DepartmentAccessDenied');

/**
 * Record `department.access.denied`. The fact names the operation and the
 * reason category only: no target department id, no params, no body. Without
 * a verified tenant there is no tenant to attribute the fact to, so nothing is
 * written. A failed audit write never turns the denial into an allow or a 500;
 * it is logged by category and the denial still stands.
 */
export async function writeDepartmentDenialAudit(
  prisma: Pick<PrismaService, 'audit_logs'> | undefined,
  denial: {
    tenantId?: string;
    actorUserId?: string;
    operationId: string;
    reason: DepartmentDenialReason;
  },
): Promise<void> {
  if (!prisma || !denial.tenantId) return;
  try {
    await prisma.audit_logs.create({
      data: {
        tenant_id: denial.tenantId,
        user_id: denial.actorUserId ?? null,
        action: DEPARTMENT_AUDIT_ACTION.denied,
        resource_type: DEPARTMENT_AUDIT_RESOURCE,
        resource_id: null,
        changes: { operation: denial.operationId, reason: denial.reason },
        status: 'denied',
      },
    });
  } catch {
    denialLogger.error(
      `department.access.denied audit not persisted: ${denial.operationId}`,
    );
  }
}
