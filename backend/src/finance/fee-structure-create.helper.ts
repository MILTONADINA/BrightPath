import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceCreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { assertFeeStructureFksInTenant } from './fee-structure-fk-guard';
import { resolveFeeStructureCreateOrganization } from './fee-structure-organization-scope.helper';
import { assertFeeStructureNotInUse } from './fee-structure-update.helper';
import { withFeeCatalogRecording } from './fee-catalog-lock.helper';
import {
  namesReplaced,
  recordReplacement,
  replacementLineage,
} from './fee-structure-lineage.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';

function normalized(value: string): string {
  return value.trim();
}

function isIdenticalEffect(
  existing: {
    amount: unknown;
    billing_frequency: string;
    is_mandatory: boolean;
    is_active: boolean;
  },
  dto: FinanceCreateFeeStructureDto,
): boolean {
  return (
    new Prisma.Decimal(existing.amount as Prisma.Decimal.Value).equals(
      dto.amount,
    ) &&
    existing.billing_frequency === normalized(dto.billing_frequency) &&
    existing.is_mandatory === (dto.is_mandatory ?? true) &&
    existing.is_active === (dto.is_active ?? true)
  );
}

/** INV-CONC-001: serialize both the duplicate lookup and its resulting write. */
export function createFinanceFeeStructureSerialized(
  prisma: PrismaService,
  tenantId: string,
  dto: FinanceCreateFeeStructureDto,
  scope?: ActorOrganizationScope,
  actorId?: string,
) {
  return withFeeCatalogRecording(
    prisma,
    tenantId,
    namesReplaced(dto),
    async (tx: Prisma.TransactionClient) => {
      const organizationId = await resolveFeeStructureCreateOrganization(
        tx,
        tenantId,
        scope,
        dto.organization_id,
      );
      await assertFeeStructureFksInTenant(
        tx,
        tenantId,
        {
          academic_year_id: dto.academic_year_id,
          grade_level_id: dto.grade_level_id,
        },
        organizationId,
      );
      const name = normalized(dto.name);
      const category = normalized(dto.category);
      const billingFrequency = normalized(dto.billing_frequency);
      const lineage = namesReplaced(dto)
        ? await replacementLineage(
            tx,
            tenantId,
            {
              organizationId,
              academicYearId: dto.academic_year_id,
              category: dto.category,
              grade: dto.grade_level_id ?? null,
              currency: null,
            },
            dto,
          )
        : null;
      const existing = await tx.fee_structures.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          academic_year_id: dto.academic_year_id,
          grade_level_id: dto.grade_level_id ?? null,
          name: exactInsensitive(name),
          category: exactInsensitive(category),
        },
      });
      if (existing?.is_active && existing.deleted_at == null) {
        const sameLineage = !lineage || existing.lineage_id === lineage;
        if (sameLineage && isIdenticalEffect(existing, dto)) return existing;
        throw new ConflictException(
          'That fee identity already exists with different billing terms',
        );
      }
      if (existing) {
        // FR-014: a fee already in use is not brought back under its version.
        await assertFeeStructureNotInUse(tx, tenantId, existing.id);
        // FR-019.a: the same checks as recording it afterwards.
        const recorded = namesReplaced(dto)
          ? await recordReplacement(
              tx,
              { tenantId, actorId },
              { ...existing, category },
              dto,
            )
          : null;
        return tx.fee_structures.update({
          where: { id: existing.id, tenant_id: tenantId },
          data: {
            organization_id: organizationId,
            name,
            category,
            amount: dto.amount,
            billing_frequency: billingFrequency,
            academic_year_id: dto.academic_year_id,
            grade_level_id: dto.grade_level_id ?? null,
            is_mandatory: dto.is_mandatory ?? true,
            is_active: dto.is_active ?? true,
            deleted_at: null,
            ...(recorded ? { lineage_id: recorded } : {}),
          },
        });
      }
      return tx.fee_structures.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          name,
          category,
          amount: dto.amount,
          billing_frequency: billingFrequency,
          academic_year_id: dto.academic_year_id,
          grade_level_id: dto.grade_level_id ?? null,
          is_mandatory: dto.is_mandatory ?? true,
          is_active: dto.is_active ?? true,
          ...(lineage ? { lineage_id: lineage } : {}),
        },
      });
    },
  );
}
