import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { FeePolicyDraftShape } from './fee-policy-validation.helper';

type FeeItemReader = Pick<
  Prisma.TransactionClient,
  'finance_fee_items' | 'terms'
>;

export interface FeeItemJoinScope {
  organization_id: string | null;
  academic_year_id: string;
}

function refuse(): never {
  throw new BadRequestException(
    'One or more fee items are not available to this fee policy',
  );
}

/**
 * features/feature-19 FR-015.a: every chosen item is a current item of the
 * draft's own school, academic year and currency, within the draft's cohort,
 * and a term-bound item's term belongs to that year. One failing item refuses
 * the whole draft; a draft that has no school, currency or cohort yet can hold
 * no item. Returns the matched rows.
 */
export async function loadUsableFeeItems(
  db: FeeItemReader,
  tenantId: string,
  scope: FeeItemJoinScope,
  draft: FeePolicyDraftShape,
) {
  const ids = draft.fee_item_ids;
  if (ids.length === 0) return [];
  const hasCohort = draft.cohort_all_grades || !!draft.cohort_grade_level_id;
  if (!scope.organization_id || !draft.currency || !hasCohort) refuse();
  const distinct = new Set(ids).size;
  const items = await db.finance_fee_items.findMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      organization_id: scope.organization_id,
      academic_year_id: scope.academic_year_id,
      currency: draft.currency,
      status: 'current',
      ...(draft.cohort_all_grades
        ? {}
        : { cohort_grade_level_id: draft.cohort_grade_level_id as string }),
    },
    select: {
      id: true,
      name: true,
      category: true,
      amount: true,
      term_id: true,
    },
    orderBy: { id: 'asc' },
    take: distinct,
  });
  if (items.length !== distinct) refuse();
  const termIds = [...new Set(items.flatMap((item) => item.term_id ?? []))];
  if (termIds.length > 0) {
    const terms = await db.terms.count({
      where: {
        id: { in: termIds },
        tenant_id: tenantId,
        academic_year_id: scope.academic_year_id,
      },
    });
    if (terms !== termIds.length) refuse();
  }
  return items;
}

/**
 * The publishing read: the item rows are share-locked first, so a supersede
 * committing beside the publication either waits or fails one of the two.
 */
export async function lockUsableFeeItems(
  tx: Prisma.TransactionClient,
  tenantId: string,
  scope: FeeItemJoinScope,
  draft: FeePolicyDraftShape,
) {
  if (draft.fee_item_ids.length > 0 && scope.organization_id) {
    await tx.$queryRaw`SELECT id FROM public.finance_fee_items
      WHERE tenant_id = ${tenantId}::uuid
        AND organization_id = ${scope.organization_id}::uuid
        AND id = ANY(${draft.fee_item_ids}::uuid[])
      FOR SHARE`;
  }
  return loadUsableFeeItems(tx, tenantId, scope, draft);
}
