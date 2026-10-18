import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  scopeCoversRecordOrganization,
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
  const row = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  if (!row) throw new NotFoundException('Class not found');
  if (write) {
    assertScopeCoversOrganization(
      scope,
      row.organization_id,
      'the class school',
    );
  } else if (!scopeCoversRecordOrganization(scope, row.organization_id)) {
    throw new ForbiddenException('Class belongs to another school');
  }
  return row;
}

export async function assertClassSectionInOrganizationScope(
  prisma: PrismaService,
  sectionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const row = await prisma.class_sections.findFirst({
    where: { id: sectionId, tenant_id: tenantId },
    select: {
      id: true,
      classes: { select: { organization_id: true } },
    },
  });
  if (!row) throw new NotFoundException('Class section not found');
  if (
    !row.classes ||
    !scopeCoversRecordOrganization(scope, row.classes.organization_id)
  ) {
    throw new ForbiddenException('Class section belongs to another school');
  }
  return row;
}
