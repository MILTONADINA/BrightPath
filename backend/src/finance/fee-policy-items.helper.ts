import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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
 * features/feature-19 FR-015.a: a usable item is a current item of the draft's
 * own school, academic year and currency, within the draft's cohort. A draft
 * that has no school, currency or cohort yet can hold no item (null).
 */
export function usableFeeItemsWhere(
  tenantId: string,
  scope: FeeItemJoinScope,
  draft: FeePolicyDraftShape,
): Prisma.finance_fee_itemsWhereInput | null {
  const hasCohort = draft.cohort_all_grades || !!draft.cohort_grade_level_id;
  if (!scope.organization_id || !draft.currency || !hasCohort) return null;
  return {
    id: { in: draft.fee_item_ids },
    tenant_id: tenantId,
    organization_id: scope.organization_id,
    academic_year_id: scope.academic_year_id,
    currency: draft.currency,
    status: 'current',
    ...(draft.cohort_all_grades
      ? {}
      : { cohort_grade_level_id: draft.cohort_grade_level_id as string }),
  };
}

/**
 * The draft write: one failing item, or a term mix, refuses the whole draft.
 */
export async function loadUsableFeeItems(
  db: FeeItemReader,
  tenantId: string,
  scope: FeeItemJoinScope,
  draft: FeePolicyDraftShape,
) {
  const ids = draft.fee_item_ids;
  if (ids.length === 0) return [];
  const where = usableFeeItemsWhere(tenantId, scope, draft);
  if (!where) refuse();
  const distinct = new Set(ids).size;
  const items = await db.finance_fee_items.findMany({
    where,
    select: { id: true, term_id: true },
    orderBy: { id: 'asc' },
    take: distinct,
  });
  if (items.length !== distinct) refuse();
  await assertOneTerm(db, tenantId, scope.academic_year_id, items);
  return items;
}

/**
 * The items' terms belong to the draft's year, and there is at most one of
 * them: a version of two terms could be charged by no batch at all.
 */
export async function assertOneTerm(
  db: FeeItemReader,
  tenantId: string,
  academicYearId: string,
  items: ReadonlyArray<{ term_id: string | null }>,
) {
  const termIds = [...new Set(items.flatMap((item) => item.term_id ?? []))];
  if (termIds.length === 0) return;
  const terms = await db.terms.findMany({
    where: {
      id: { in: termIds },
      tenant_id: tenantId,
      academic_year_id: academicYearId,
    },
    select: { name: true },
    orderBy: { number: 'asc' },
    take: termIds.length,
  });
  if (terms.length !== termIds.length) refuse();
  if (terms.length > 1) {
    throw new DomainException(
      ErrorCode.FINANCE_FEE_POLICY_AMBIGUOUS,
      `Fee items of different terms (${terms.map((term) => term.name).join(', ')}) cannot share one fee policy: draft one policy for each term`,
      { fields: ['fee_item_ids'] },
    );
  }
}

/**
 * Share-locks the draft's item rows before publication reads them, so a
 * supersede committing beside it either waits or fails one of the two.
 */
export async function lockFeeItems(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string | null,
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0 || !organizationId) return;
  await tx.$queryRaw`SELECT id FROM public.finance_fee_items
    WHERE tenant_id = ${tenantId}::uuid
      AND organization_id = ${organizationId}::uuid
      AND id = ANY(${[...ids]}::uuid[])
    FOR SHARE`;
}
