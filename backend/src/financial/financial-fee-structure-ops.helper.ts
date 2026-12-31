import {
  assertPlaceAndKindMayChange,
  changedPlaceAndKind,
} from '../finance/fee-structure-lineage.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { ConflictException } from '@nestjs/common';
import { assertFeeStructureFksInTenant } from '../finance/fee-structure-fk-guard';
import type { FinanceUpdateFeeStructureDto } from '../finance/dto/update-fee-structure.dto';
import {
  assertFeeStructureNotInUse,
  changesInterpretation,
} from '../finance/fee-structure-update.helper';
import {
  feeStructureReadScopeWhere,
  feeStructureWriteScopeWhere,
  resolveFeeStructureCreateOrganization,
} from '../finance/fee-structure-organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  buildFeeStructureCreateData,
  findExistingFeeStructure,
  legacyFeeStructureEffectMatches,
} from './fee-structure-dedup.helper';
import { buildFeeStructureUpdateData } from './fee-structure-update.helper';
import { withFeeCatalogLock } from '../finance/fee-catalog-lock.helper';
import { assertFeeStructureGradePairs } from '../finance/fee-structure-grade-pair.helper';

export function createLegacyFeeStructure(
  prisma: PrismaService,
  tenantId: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  return withFeeCatalogLock(prisma, tenantId, async (tx) => {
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
    if (existing) {
      if (legacyFeeStructureEffectMatches(existing, data)) return existing;
      throw new ConflictException(
        'That fee identity already exists with different billing terms',
      );
    }
    return tx.fee_structures.create({
      data: buildFeeStructureCreateData(tenantId, data, organizationId),
    });
  });
}

export async function listLegacyFeeStructures(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  const rows = await prisma.fee_structures.findMany({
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
  assertFeeStructureGradePairs(rows);
  return rows;
}

export async function updateLegacyFeeStructure(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  return withFeeCatalogLock(prisma, tenantId, async (tx) => {
    const current = await tx.fee_structures.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...feeStructureWriteScopeWhere(scope),
      },
    });
    if (!current) return { count: 0 };
    // FR-014: the same in-use rule as the finance update path.
    const patch = data as FinanceUpdateFeeStructureDto;
    if (changesInterpretation(patch, current, current.organization_id)) {
      await assertFeeStructureNotInUse(tx, tenantId, id);
    }
    await assertFeeStructureFksInTenant(
      tx,
      tenantId,
      {
        academic_year_id: data.academic_year_id as string | undefined,
        grade_level_id: data.grade_level_id as string | undefined,
      },
      current.organization_id,
    );
    // FR-019.f: the same fixed fields as the finance update path.
    await assertPlaceAndKindMayChange(
      tx,
      tenantId,
      id,
      current.lineage_id,
      changedPlaceAndKind(current, patch),
    );
    return tx.fee_structures.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        ...feeStructureWriteScopeWhere(scope),
      },
      data: buildFeeStructureUpdateData(data),
    });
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
