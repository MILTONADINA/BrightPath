import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 13 (FR-002, ADR-006): the tenant plus school-leaf scope a department
 * capability was granted at. Prisma runs as service_role and bypasses RLS, so
 * every department query predicates BOTH `tenant_id` and the leaf
 * `organization_id`; a tenant-only predicate is not sufficient for sibling
 * leaves, and the legacy `school_id` mirror is never a scope predicate.
 */
export interface DepartmentLeafScope {
  tenantId: string;
  /** Non-empty list of leaves; an empty list denies. */
  organizationIds: readonly string[];
  /** The verified subject, recorded on audit facts only; never a scope. */
  actorUserId?: string;
}

/** Read the scope the capability guard attached; fail closed without it. */
export function requireDepartmentScope(req: {
  departmentScope?: DepartmentLeafScope;
}): DepartmentLeafScope {
  const scope = req.departmentScope;
  if (!scope?.tenantId || !scope.organizationIds?.length) {
    throw new ForbiddenException('Department scope is not established');
  }
  return scope;
}

/** The `where` fragment every department read and write carries. */
export function departmentScopeWhere(
  scope: DepartmentLeafScope,
): Prisma.departmentsWhereInput {
  return {
    tenant_id: scope.tenantId,
    organization_id: { in: [...scope.organizationIds] },
  };
}

/**
 * Narrow the scope to a requested leaf (list filter or write target). A leaf
 * outside the granted scope answers 404 with no existence signal.
 */
export function narrowToLeaf(
  scope: DepartmentLeafScope,
  organizationId: string | undefined,
): DepartmentLeafScope {
  if (organizationId === undefined) return scope;
  if (!scope.organizationIds.includes(organizationId)) {
    throw new NotFoundException('School not found');
  }
  return { ...scope, organizationIds: [organizationId] };
}

/**
 * A new department must name its leaf: a NULL `organization_id` would put the
 * row outside every leaf, and NULL is never a wildcard.
 */
export function requireWriteLeaf(
  scope: DepartmentLeafScope,
  organizationId: string | undefined | null,
): string {
  if (!organizationId) {
    throw new BadRequestException('school_id is required');
  }
  narrowToLeaf(scope, organizationId);
  return organizationId;
}

/**
 * 404 unless the department exists inside the caller's tenant and leaves;
 * answers the department's school.
 */
export async function assertDepartmentInScope(
  prisma: Pick<PrismaService, 'departments'>,
  id: string,
  scope: DepartmentLeafScope,
): Promise<string | null> {
  const row = await prisma.departments.findFirst({
    where: { id, ...departmentScopeWhere(scope) },
    select: { id: true, organization_id: true },
  });
  if (!row) throw new NotFoundException('Department not found');
  return row.organization_id;
}

/**
 * The `:id` of a department route: a UUID, in one letter case past the edge,
 * since the column that names a department in text is compared as written.
 */
export const DepartmentId = () =>
  Param('id', ParseUUIDPipe, {
    transform: (id: string): string => id.toLowerCase(),
  });
