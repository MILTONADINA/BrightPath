import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** The fee a person says is replaced: a structure or an item, not both. */
export interface Replaces {
  replaces_fee_structure_id?: string;
  replaces_fee_item_id?: string;
}

export const namesReplaced = (dto: Replaces) =>
  !!(dto.replaces_fee_structure_id || dto.replaces_fee_item_id);

/**
 * features/feature-19 FR-019.a: the lineage a fee takes when a person records
 * that it replaces another one of the same school and year. It is the id of
 * the first structure, or the item key of the first item, of that chain.
 */
export async function replacementLineage(
  tx: Prisma.TransactionClient,
  tenantId: string,
  target: { organizationId: string | null; academicYearId: string },
  dto: Replaces,
): Promise<string> {
  if (dto.replaces_fee_structure_id && dto.replaces_fee_item_id) {
    throw new BadRequestException('Name one replaced fee, not two');
  }
  if (dto.replaces_fee_item_id) {
    const item = target.organizationId
      ? await tx.finance_fee_items.findFirst({
          where: {
            id: dto.replaces_fee_item_id,
            tenant_id: tenantId,
            organization_id: target.organizationId,
            academic_year_id: target.academicYearId,
          },
          select: { item_key: true, lineage_id: true },
        })
      : null;
    if (!item)
      throw new NotFoundException('The replaced fee item was not found');
    return item.lineage_id ?? item.item_key;
  }
  const replaced = await tx.fee_structures.findFirst({
    where: {
      id: dto.replaces_fee_structure_id,
      tenant_id: tenantId,
      academic_year_id: target.academicYearId,
      OR: [
        { organization_id: target.organizationId },
        { organization_id: null },
      ],
    },
    select: { id: true, lineage_id: true },
  });
  if (!replaced) {
    throw new NotFoundException('The replaced fee structure was not found');
  }
  return replaced.lineage_id ?? replaced.id;
}

/**
 * Records the relation on an existing structure, once. Structures already
 * recorded as replacing this one follow it into the older chain.
 */
export async function recordReplacement(
  tx: Prisma.TransactionClient,
  tenantId: string,
  current: {
    id: string;
    lineage_id: string | null;
    organization_id: string | null;
    academic_year_id: string;
  },
  dto: Replaces,
): Promise<string> {
  const lineage = await replacementLineage(
    tx,
    tenantId,
    {
      organizationId: current.organization_id,
      academicYearId: current.academic_year_id,
    },
    dto,
  );
  if (current.lineage_id === lineage) return lineage;
  if (current.lineage_id || lineage === current.id) {
    throw new ConflictException(
      'What this fee replaces is recorded once and cannot go in a circle',
    );
  }
  await tx.fee_structures.updateMany({
    where: { tenant_id: tenantId, lineage_id: current.id },
    data: { lineage_id: lineage },
  });
  return lineage;
}
