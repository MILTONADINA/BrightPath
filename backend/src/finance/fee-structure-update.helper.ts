import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceUpdateFeeStructureDto } from './dto/update-fee-structure.dto';
import { assertFeeStructureFksInTenant } from './fee-structure-fk-guard';
import {
  feeStructureWriteScopeWhere,
  resolveFeeStructureUpdateOrganization,
} from './fee-structure-organization-scope.helper';

function normalized(value: string): string {
  return value.trim();
}

function updateData(
  dto: FinanceUpdateFeeStructureDto,
  organizationId: string | null,
  organizationChanged: boolean,
): Prisma.fee_structuresUncheckedUpdateInput {
  const data: Prisma.fee_structuresUncheckedUpdateInput = {};
  if (dto.name !== undefined) data.name = normalized(dto.name);
  if (dto.category !== undefined) data.category = normalized(dto.category);
  if (dto.amount !== undefined) data.amount = dto.amount;
  if (dto.billing_frequency !== undefined)
    data.billing_frequency = normalized(dto.billing_frequency);
  if (dto.is_mandatory !== undefined) data.is_mandatory = dto.is_mandatory;
  if (dto.is_active !== undefined) data.is_active = dto.is_active;
  if (dto.academic_year_id !== undefined)
    data.academic_year_id = dto.academic_year_id;
  if (dto.grade_level_id !== undefined)
    data.grade_level_id = dto.grade_level_id;
  if (organizationChanged) data.organization_id = organizationId;
  return data;
}

/** INV-CONC-001: POST and PATCH share one tenant catalog lock and one collision decision. */
export function updateFinanceFeeStructureSerialized(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  dto: FinanceUpdateFeeStructureDto,
  scope?: ActorOrganizationScope,
) {
  return withNaturalKeyLock(
    prisma,
    'fee-structure-catalog',
    [tenantId],
    async (tx) => {
      const current = await tx.fee_structures.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          ...feeStructureWriteScopeWhere(scope),
        },
      });
      if (!current) throw new NotFoundException('Fee structure not found');

      const organizationId = await resolveFeeStructureUpdateOrganization(
        tx,
        tenantId,
        scope,
        current.organization_id,
        dto.organization_id,
      );
      const academicYearId = dto.academic_year_id ?? current.academic_year_id;
      const gradeLevelId =
        dto.grade_level_id === undefined
          ? current.grade_level_id
          : dto.grade_level_id;
      if (
        dto.academic_year_id !== undefined ||
        dto.grade_level_id !== undefined ||
        dto.organization_id !== undefined
      ) {
        await assertFeeStructureFksInTenant(
          tx,
          tenantId,
          {
            academic_year_id: academicYearId,
            grade_level_id: gradeLevelId,
          },
          organizationId,
        );
      }

      const willBeActive = dto.is_active ?? current.is_active;
      if (willBeActive) {
        const collision = await tx.fee_structures.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            academic_year_id: academicYearId,
            grade_level_id: gradeLevelId,
            name: {
              equals: normalized(dto.name ?? current.name),
              mode: 'insensitive',
            },
            category: {
              equals: normalized(dto.category ?? current.category),
              mode: 'insensitive',
            },
            is_active: true,
            deleted_at: null,
            id: { not: id },
          },
          select: { id: true },
        });
        if (collision)
          throw new ConflictException(
            'An active fee structure already uses that billing identity',
          );
      }

      return tx.fee_structures.update({
        where: { id, tenant_id: tenantId },
        data: updateData(
          dto,
          organizationId,
          organizationId !== current.organization_id,
        ),
      });
    },
  );
}
