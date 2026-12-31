import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export function classOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.classesWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/**
 * Read AND write lookups carry the school predicate in the query: a
 * sibling-school class is the same 404 as a missing one (no existence oracle).
 * A write that re-points the class at another school is refused separately by
 * `assertScopeCoversOrganization` on the target school.
 */
export async function assertClassInOrganizationScope(
  prisma: PrismaService,
  classId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const row = await prisma.classes.findFirst({
    where: {
      id: classId,
      tenant_id: tenantId,
      ...classOrganizationWhere(scope),
    },
    select: { id: true, organization_id: true, source_cohort_key: true },
  });
  if (!row) throw new NotFoundException('Class not found');
  return row;
}

/**
 * Class predicate of a section lookup. A school-scoped reader sees only
 * sections of a class in its schools. A section with no class belongs to no
 * school, so only a tenant-wide reader may see it: the predicate is omitted
 * for tenant-wide scope (same rule as `ClassSectionSchoolScopeGuard`).
 */
export function classSectionOrganizationWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.class_sectionsWhereInput {
  if (scope.tenantWide) return {};
  return {
    classes: { is: { tenant_id: tenantId, ...classOrganizationWhere(scope) } },
  };
}

/**
 * INV-TENANCY-013: a section read carries tenant + id + the caller's school
 * predicate in ONE query. A sibling-school or foreign-tenant section matches
 * nothing and is the same 404 as a missing one (no existence oracle).
 */
export async function assertClassSectionInOrganizationScope(
  prisma: PrismaService,
  sectionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  // INV-TENANCY-001: an undefined tenant_id filter is dropped by Prisma, so
  // another tenant's section would be found. Refuse before the query.
  requireTenantId(tenantId);
  // A missing section id would match any section of the tenant.
  if (!sectionId) throw new NotFoundException('Class section not found');
  const row = await prisma.class_sections.findFirst({
    where: {
      id: sectionId,
      tenant_id: tenantId,
      ...classSectionOrganizationWhere(tenantId, scope),
    },
    select: { id: true },
  });
  if (!row) throw new NotFoundException('Class section not found');
  return row;
}
