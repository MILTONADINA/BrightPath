import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withFeeCatalogRecording } from './fee-catalog-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceUpdateFeeStructureDto } from './dto/update-fee-structure.dto';
import { assertFeeStructureFksInTenant } from './fee-structure-fk-guard';
import { writeFinanceLegacyAudit } from './finance-legacy-audit.helper';
import {
  feeStructureWriteScopeWhere,
  resolveFeeStructureUpdateOrganization,
} from './fee-structure-organization-scope.helper';
import {
  assertPlaceAndKindMayChange,
  changedPlaceAndKind,
  namesReplaced,
  recordReplacement,
} from './fee-structure-lineage.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';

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

type FeeStructureRow = {
  id: string;
  name: string;
  category: string;
  amount: Prisma.Decimal;
  billing_frequency: string;
  academic_year_id: string;
  grade_level_id: string | null;
  organization_id: string | null;
};

/** True when the patch changes how the fee is interpreted (not just activity). */
export function changesInterpretation(
  dto: FinanceUpdateFeeStructureDto,
  current: FeeStructureRow,
  organizationId: string | null,
): boolean {
  return (
    (dto.name !== undefined && normalized(dto.name) !== current.name) ||
    (dto.category !== undefined &&
      normalized(dto.category) !== current.category) ||
    (dto.amount !== undefined &&
      !new Prisma.Decimal(dto.amount).equals(current.amount)) ||
    (dto.billing_frequency !== undefined &&
      normalized(dto.billing_frequency) !== current.billing_frequency) ||
    (dto.academic_year_id !== undefined &&
      dto.academic_year_id !== current.academic_year_id) ||
    (dto.grade_level_id !== undefined &&
      dto.grade_level_id !== current.grade_level_id) ||
    organizationId !== current.organization_id
  );
}

/**
 * FR-014 / BP-FEE-ITEM-AC-001: a fee already behind an issued invoice line or
 * frozen into a published fee-policy version is in use. Changing its name,
 * category, amount, frequency, period, grade or school would change the
 * interpretation of issued obligations, so it is refused with 409; the fee is
 * superseded by a new fee and a new version instead. (Toggling is_active or
 * is_mandatory does not change an issued obligation.)
 */
export async function assertFeeStructureNotInUse(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<void> {
  const [line, version] = await Promise.all([
    tx.invoice_items.findFirst({
      where: {
        tenant_id: tenantId,
        fee_structure_id: id,
        invoices: { tenant_id: tenantId, deleted_at: null },
      },
      select: { id: true },
    }),
    tx.fee_policy_versions.findFirst({
      where: {
        tenant_id: tenantId,
        status: 'published',
        fee_structure_ids: { has: id },
      },
      select: { id: true },
    }),
  ]);
  if (line || version) {
    throw new DomainException(
      ErrorCode.FINANCE_FEE_ITEM_IN_USE,
      'This fee is referenced by an issued invoice or a published fee-policy version and cannot change',
    );
  }
}

/** INV-CONC-001: POST and PATCH share one tenant catalog lock and one collision decision. */
export function updateFinanceFeeStructureSerialized(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  dto: FinanceUpdateFeeStructureDto,
  scope?: ActorOrganizationScope,
  actorId?: string,
) {
  return withFeeCatalogRecording(
    prisma,
    tenantId,
    namesReplaced(dto),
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
      if (changesInterpretation(dto, current, organizationId)) {
        await assertFeeStructureNotInUse(tx, tenantId, id);
      }
      const academicYearId = dto.academic_year_id ?? current.academic_year_id;
      const gradeLevelId =
        dto.grade_level_id === undefined
          ? current.grade_level_id
          : dto.grade_level_id;
      await assertPlaceAndKindMayChange(
        tx,
        tenantId,
        id,
        current.lineage_id,
        changedPlaceAndKind(current, {
          organization_id: organizationId,
          academic_year_id: academicYearId,
          category: dto.category,
          grade_level_id: gradeLevelId,
        }),
      );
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
            name: exactInsensitive(normalized(dto.name ?? current.name)),
            category: exactInsensitive(
              normalized(dto.category ?? current.category),
            ),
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

      const lineage = namesReplaced(dto)
        ? await recordReplacement(
            tx,
            { tenantId, actorId },
            {
              ...current,
              organization_id: organizationId,
              academic_year_id: academicYearId,
              category: dto.category ?? current.category,
              grade_level_id: gradeLevelId,
            },
            dto,
          )
        : undefined;
      const updated = await tx.fee_structures.update({
        where: { id, tenant_id: tenantId },
        data: {
          ...updateData(
            dto,
            organizationId,
            organizationId !== current.organization_id,
          ),
          ...(lineage ? { lineage_id: lineage } : {}),
        },
      });
      // FR-004: the edit and its audit fact share this transaction; the fact
      // carries opaque ids only (no name, amount or category).
      await writeFinanceLegacyAudit(tx, {
        tenantId,
        actorId,
        resourceType: 'FeeStructure',
        resourceId: id,
        organizationId,
        action: 'finance.fee_structure.updated',
      });
      return updated;
    },
  );
}
