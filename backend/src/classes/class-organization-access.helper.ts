import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

export function classOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.classesWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export async function assertClassInOrganizationScope(
  prisma: PrismaService,
  classId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  write = false,
) {
  // A read carries the school predicate IN the query: a sibling-school class is
  // the same 404 as a missing one (no existence oracle). A write keeps the
  // lookup unscoped so the 403 below names the authority gap.
  const row = await prisma.classes.findFirst({
    where: {
      id: classId,
      tenant_id: tenantId,
      ...(write ? {} : classOrganizationWhere(scope)),
    },
    select: { id: true, organization_id: true },
  });
  if (!row) throw new NotFoundException('Class not found');
  if (write) {
    assertScopeCoversOrganization(
      scope,
      row.organization_id,
      'the class school',
    );
  }
  return row;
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
  const row = await prisma.class_sections.findFirst({
    where: {
      id: sectionId,
      tenant_id: tenantId,
      classes: {
        is: { tenant_id: tenantId, ...classOrganizationWhere(scope) },
      },
    },
    select: { id: true },
  });
  if (!row) throw new NotFoundException('Class section not found');
  return row;
}
