import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { assertFeeStructureFksInTenant } from '../finance/fee-structure-fk-guard';
import {
  feeStructureReadScopeWhere,
  feeStructureWriteScopeWhere,
  resolveFeeStructureCreateOrganization,
} from '../finance/fee-structure-organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  buildFeeStructureCreateData,
  findExistingFeeStructure,
} from './fee-structure-dedup.helper';
import { buildFeeStructureUpdateData } from './fee-structure-update.helper';

export function createLegacyFeeStructure(
  prisma: PrismaService,
  tenantId: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  return withNaturalKeyLock(
    prisma,
    'fee-structure',
    [
      tenantId,
      data.academic_year_id,
      data.grade_level_id ?? null,
      data.name,
      data.category,
    ],
    async (tx) => {
      const organizationId = await resolveFeeStructureCreateOrganization(
        tx,
        tenantId,
        scope,
        undefined,
      );
      await assertFeeStructureFksInTenant(
        tx,
        tenantId,
        {
          academic_year_id: data.academic_year_id as string | undefined,
          grade_level_id: data.grade_level_id as string | undefined,
        },
        organizationId,
      );
      const existing = await findExistingFeeStructure(
        tx,
        tenantId,
        data,
        organizationId,
      );
      if (existing) return existing;
      return tx.fee_structures.create({
        data: buildFeeStructureCreateData(tenantId, data, organizationId),
      });
    },
  );
}

export function listLegacyFeeStructures(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  return prisma.fee_structures.findMany({
    where: {
      tenant_id: tenantId,
      is_active: true,
      deleted_at: null,
      ...feeStructureReadScopeWhere(scope),
    },
    take: 100,
    orderBy: { created_at: 'desc' },
    include: { grade_levels: true, academic_years: true },
  });
}

export async function updateLegacyFeeStructure(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  const current = await prisma.fee_structures.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...feeStructureWriteScopeWhere(scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!current) return { count: 0 };
  await assertFeeStructureFksInTenant(
    prisma,
    tenantId,
    {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | undefined,
    },
    current.organization_id,
  );
  return prisma.fee_structures.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      ...feeStructureWriteScopeWhere(scope),
    },
    data: buildFeeStructureUpdateData(data),
  });
}

export function deleteLegacyFeeStructure(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  scope?: ActorOrganizationScope,
) {
  return prisma.fee_structures.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      ...feeStructureWriteScopeWhere(scope),
    },
    data: { is_active: false, updated_at: new Date() },
  });
}
