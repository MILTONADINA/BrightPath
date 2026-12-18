import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { assertClassFksInTenant, ClassFkInput } from './class-fk-guard';
import { assertClassInOrganizationScope } from './class-organization-access.helper';
import { softDeleteClassCascade } from './class-soft-delete.helper';

export async function createScopedClass(
  prisma: PrismaService,
  data: Prisma.classesUncheckedCreateInput,
  scope: ActorOrganizationScope,
) {
  assertScopeCoversOrganization(
    scope,
    data.organization_id,
    'the class school',
  );
  await assertClassFksInTenant(
    prisma,
    data.tenant_id,
    data.organization_id,
    data,
  );
  return prisma.$transaction(async (tx) => {
    const newClass = await tx.classes.create({ data });
    await tx.class_sections.create({
      data: {
        tenant_id: data.tenant_id,
        name: `${newClass.name} - Stream A`,
        code: data.code ? `${data.code}-A` : undefined,
        class_id: newClass.id,
        academic_year_id: data.academic_year_id,
        grade_level_id: data.grade_level_id,
        capacity: data.capacity,
        room_number: data.room_number,
      },
    });
    return newClass;
  });
}

export async function updateScopedClass(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.classesUncheckedUpdateInput,
  scope: ActorOrganizationScope,
) {
  // Tenant + id + school in ONE query: a sibling-school class is a 404, not 403.
  const existing = await assertClassInOrganizationScope(
    prisma,
    id,
    tenantId,
    scope,
  );
  const organizationId =
    typeof data.organization_id === 'string'
      ? data.organization_id
      : existing.organization_id;
  assertScopeCoversOrganization(scope, organizationId, 'the class school');
  await assertClassFksInTenant(
    prisma,
    tenantId,
    organizationId,
    data as ClassFkInput,
  );
  return prisma.classes.update({
    where: {
      id,
      tenant_id: tenantId,
      organization_id: existing.organization_id,
    },
    data,
  });
}

export async function removeScopedClass(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  await assertClassInOrganizationScope(prisma, id, tenantId, scope);
  return softDeleteClassCascade(prisma, id, tenantId);
}
