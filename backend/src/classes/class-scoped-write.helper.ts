import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { derivedClassEdit } from './class-derived.guard';
import { assertClassFksInTenant, ClassFkInput } from './class-fk-guard';
import { assertClassInOrganizationScope } from './class-organization-access.helper';
import { softDeleteClassCascade } from './class-soft-delete.helper';

export async function createScopedClass(
  prisma: PrismaService,
  data: Prisma.classesUncheckedCreateInput,
  scope: ActorOrganizationScope,
) {
  try {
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
    return await prisma.$transaction(async (tx) => {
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
  } catch (error) {
    throw releaseIfNothingWritten(error);
  }
}

/**
 * FR-016: a refusal before the write, or a constraint the database refused
 * (the transaction rolled back), left nothing behind, so the Idempotency-Key is
 * released and the corrected form can be sent. Anything else stays
 * indeterminate.
 */
function releaseIfNothingWritten(error: unknown): unknown {
  if (
    error instanceof HttpException ||
    error instanceof Prisma.PrismaClientKnownRequestError
  )
    Object.assign(error, { provenNoEffect: true });
  return error;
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
  const change = existing.source_cohort_key
    ? derivedClassEdit(
        await prisma.classes.findFirstOrThrow({
          where: {
            id,
            tenant_id: tenantId,
            organization_id: existing.organization_id,
          },
        }),
        data,
      )
    : data;
  const organizationId =
    typeof change.organization_id === 'string'
      ? change.organization_id
      : existing.organization_id;
  assertScopeCoversOrganization(scope, organizationId, 'the class school');
  await assertClassFksInTenant(
    prisma,
    tenantId,
    organizationId,
    change as ClassFkInput,
  );
  return prisma.classes.update({
    where: {
      id,
      tenant_id: tenantId,
      organization_id: existing.organization_id,
    },
    data: change,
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
