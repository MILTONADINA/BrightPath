import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  mayBeSameFee,
  sameCurrency,
  type FeeScope,
} from './fee-component.helper';
import { assertRecordable } from './fee-replacement-guard.helper';

/** The fee a person says is replaced: a structure or an item, not both. */
export interface Replaces {
  replaces_fee_structure_id?: string;
  replaces_fee_item_id?: string;
}

export const namesReplaced = (dto: Replaces) =>
  !!(dto.replaces_fee_structure_id || dto.replaces_fee_item_id);

/** The fee that replaces: where it is and what kind of fee it is. */
export interface ReplacingFee extends FeeScope {
  organizationId: string | null;
  academicYearId: string;
}

/** FR-019.f: one category, one currency, grades one learner can be in. */
function assertSameKind(fee: FeeScope, replaced: FeeScope & { name: string }) {
  if (
    !mayBeSameFee(fee, replaced) ||
    !sameCurrency(fee.currency, replaced.currency)
  ) {
    throw new ConflictException(
      `This fee cannot replace '${replaced.name}': a fee replaces only a fee of the same category and currency, for the same grade`,
    );
  }
}

/**
 * features/feature-19 FR-019.a: the lineage a fee takes when a person records
 * that it replaces another one of the same school and year. It is the id of
 * the first structure, or the item key of the first item, of that chain.
 */
export async function replacementLineage(
  tx: Prisma.TransactionClient,
  tenantId: string,
  target: ReplacingFee,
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
          select: {
            item_key: true,
            lineage_id: true,
            name: true,
            category: true,
            cohort_grade_level_id: true,
            currency: true,
          },
        })
      : null;
    if (!item)
      throw new NotFoundException('The replaced fee item was not found');
    assertSameKind(target, { ...item, grade: item.cohort_grade_level_id });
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
    select: {
      id: true,
      lineage_id: true,
      name: true,
      category: true,
      grade_level_id: true,
      currency: true,
    },
  });
  if (!replaced) {
    throw new NotFoundException('The replaced fee structure was not found');
  }
  assertSameKind(target, { ...replaced, grade: replaced.grade_level_id });
  return replaced.lineage_id ?? replaced.id;
}

/**
 * Records the relation on an existing structure, once. Structures already
 * recorded as replacing this one follow it into the older chain.
 */
export async function recordReplacement(
  tx: Prisma.TransactionClient,
  who: { tenantId: string; actorId: string | undefined },
  current: {
    id: string;
    lineage_id: string | null;
    organization_id: string | null;
    academic_year_id: string;
    category: string;
    grade_level_id: string | null;
    currency: string | null;
  },
  dto: Replaces,
): Promise<string> {
  const lineage = await replacementLineage(
    tx,
    who.tenantId,
    {
      organizationId: current.organization_id,
      academicYearId: current.academic_year_id,
      category: current.category,
      grade: current.grade_level_id,
      currency: current.currency,
    },
    dto,
  );
  if (current.lineage_id === lineage) return lineage;
  if (current.lineage_id || lineage === current.id) {
    throw new ConflictException(
      'What this fee replaces is recorded once and cannot go in a circle',
    );
  }
  await assertRecordable(
    tx,
    { ...who, organizationId: current.organization_id },
    { key: current.id },
    lineage,
  );
  await tx.fee_structures.updateMany({
    where: { tenant_id: who.tenantId, lineage_id: current.id },
    data: { lineage_id: lineage },
  });
  return lineage;
}

type PlaceAndKind = {
  organization_id: string | null;
  academic_year_id: string;
  category: string;
  grade_level_id: string | null;
};

/** The plain names of the fixed fields that `next` would change. */
export function changedPlaceAndKind(
  current: PlaceAndKind,
  next: Partial<PlaceAndKind>,
): string[] {
  const differs = <K extends keyof PlaceAndKind>(key: K) =>
    next[key] !== undefined && next[key] !== current[key];
  return [
    differs('organization_id') && 'school',
    differs('academic_year_id') && 'academic year',
    next.category !== undefined &&
      next.category.trim().toLowerCase() !== current.category.toLowerCase() &&
      'category',
    differs('grade_level_id') && 'grade',
  ].filter((field): field is string => !!field);
}

/**
 * features/feature-19 FR-019.f: a replacement was recorded between two fees of
 * one school and academic year and of one kind, so those stay once either fee
 * takes part. `key` is a structure id or an item key; `changed` names, in
 * plain words, the fields this write would change.
 */
export async function assertPlaceAndKindMayChange(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: string,
  lineageId: string | null,
  changed: string[],
): Promise<void> {
  if (changed.length === 0) return;
  const where = { tenant_id: tenantId, lineage_id: key };
  const select = { id: true };
  if (
    lineageId ||
    (await tx.fee_structures.findFirst({ where, select })) ||
    (await tx.finance_fee_items.findFirst({ where, select }))
  ) {
    const fields = changed.join(' and ');
    throw new ConflictException(
      `This fee is part of a recorded replacement, so its ${fields} cannot change: the replacement was recorded between two fees of the same ${fields}. Create a new fee instead`,
    );
  }
}
