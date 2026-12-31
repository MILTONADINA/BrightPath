import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { requireExplicitCurrency } from '../../finance/currency-default';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameCurrency,
  assertSameIntent,
  exactMoney,
  semanticDigest,
} from '../finance-collection-intent.helper';
import { writeFinanceCollectionAudit } from './finance-collection-audit.helper';
import {
  assertFeeItemNotInUse,
  assertFeeItemScope,
  assertNoOverlap,
  toFeeItemResponse,
} from './finance-fee-item-rules.helper';
import type {
  FinanceFeeItemCreateDto,
  FinanceFeeItemSupersedeDto,
} from './finance-fee-item.dto';
import {
  assertPlaceAndKindMayChange,
  namesReplaced,
  replacementLineage,
} from '../../finance/fee-structure-lineage.helper';

type Tx = Prisma.TransactionClient;

export interface FeeItemActor {
  tenantId: string;
  scope: ActorOrganizationScope;
  actorId: string;
}

export function createDigest(dto: FinanceFeeItemCreateDto): string {
  return semanticDigest('finance.fee_item.create', {
    organization_id: dto.organization_id,
    academic_year_id: dto.academic_year_id,
    term_id: dto.term_id ?? null,
    cohort_grade_level_id: dto.cohort_grade_level_id,
    name: dto.name.trim(),
    category: dto.category.trim(),
    amount: dto.amount,
    currency: dto.currency,
    due_rule: dto.due_rule,
    due_offset: String(dto.due_offset),
    // Present only when named, so a stored digest without them stays valid.
    ...(dto.replaces_fee_structure_id
      ? { replaces_fee_structure_id: dto.replaces_fee_structure_id }
      : {}),
    ...(dto.replaces_fee_item_id
      ? { replaces_fee_item_id: dto.replaces_fee_item_id }
      : {}),
  });
}

export function supersedeDigest(
  id: string,
  dto: FinanceFeeItemSupersedeDto,
): string {
  return semanticDigest('finance.fee_item.supersede', {
    fee_item_id: id,
    expected_version: String(dto.expected_version),
    organization_id: dto.organization_id,
    cohort_grade_level_id: dto.cohort_grade_level_id,
    name: dto.name.trim(),
    category: dto.category.trim(),
    amount: dto.amount,
    currency: dto.currency,
    due_rule: dto.due_rule,
    due_offset: String(dto.due_offset),
  });
}

/** One school's fee-item writes serialise; a racing unique hit is a 409, not a 500. */
export async function withFeeItemSchoolLock<T>(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  work: (tx: Tx) => Promise<T>,
): Promise<T> {
  try {
    return await withNaturalKeyLock(
      prisma,
      'finance-fee-items',
      [tenantId, organizationId],
      work,
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new DomainException(
        ErrorCode.FINANCE_FEE_ITEM_VERSION_CONFLICT,
        'A concurrent change to this fee item won; reload and retry',
      );
    }
    throw error;
  }
}

/** Replay of an already-committed intent in the caller's schools, if any. */
export async function replayFeeItemIntent(
  tx: Tx,
  actor: FeeItemActor,
  intentId: string,
  digest: string,
) {
  const row = await tx.finance_fee_items.findFirst({
    where: {
      tenant_id: actor.tenantId,
      intent_id: intentId,
      organization_id: { in: actor.scope.organizationIds },
    },
  });
  if (!row) return null;
  assertSameIntent(row.semantic_digest, digest);
  return toFeeItemResponse(row);
}

export async function createFeeItemInTx(
  tx: Tx,
  actor: FeeItemActor,
  dto: FinanceFeeItemCreateDto,
  digest: string,
) {
  // FR-009: the shape check admits any three capitals; only a supported ISO
  // 4217 code may become a stored fee unit.
  requireExplicitCurrency(dto.currency, 'fee item');
  const itemScope = {
    tenantId: actor.tenantId,
    organizationId: dto.organization_id,
    academicYearId: dto.academic_year_id,
    termId: dto.term_id ?? null,
    cohortGradeLevelId: dto.cohort_grade_level_id,
  };
  await assertFeeItemScope(tx, itemScope);
  await assertNoOverlap(tx, itemScope, dto);
  const lineage = namesReplaced(dto)
    ? await replacementLineage(
        tx,
        actor.tenantId,
        {
          ...itemScope,
          category: dto.category,
          grade: dto.cohort_grade_level_id,
          currency: dto.currency,
        },
        dto,
      )
    : null;
  const id = randomUUID();
  const row = await tx.finance_fee_items.create({
    data: {
      id,
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      item_key: id,
      lineage_id: lineage,
      version: 1,
      status: 'current',
      academic_year_id: dto.academic_year_id,
      term_id: dto.term_id ?? null,
      cohort_grade_level_id: dto.cohort_grade_level_id,
      name: dto.name.trim(),
      category: dto.category.trim(),
      amount: exactMoney(dto.amount),
      currency: dto.currency,
      due_rule: dto.due_rule,
      due_offset: dto.due_offset,
      intent_id: dto.intent_id,
      semantic_digest: digest,
      created_by: actor.actorId,
    },
  });
  await writeFinanceCollectionAudit(
    tx,
    {
      tenantId: actor.tenantId,
      actorId: actor.actorId,
      resourceType: 'FinanceFeeItem',
      resourceId: row.id,
      action: 'finance.fee.drafted',
    },
    {
      organizationId: dto.organization_id,
      operation: 'finance.fee_item.create',
      intentId: dto.intent_id,
    },
  );
  return toFeeItemResponse(row);
}

function versionConflict(): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_FEE_ITEM_VERSION_CONFLICT,
    'This fee item changed; reload and retry',
  );
}

/**
 * Supersede = retire the current row (compare-and-set on status and version)
 * and append version + 1. Stale version, a changed school, cohort or currency,
 * an overlap or an in-use lineage refuse with the prior row untouched.
 */
export async function supersedeFeeItemInTx(
  tx: Tx,
  actor: FeeItemActor,
  id: string,
  dto: FinanceFeeItemSupersedeDto,
  digest: string,
) {
  const { tenantId } = actor;
  const prior = await tx.finance_fee_items.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      organization_id: { in: actor.scope.organizationIds },
    },
  });
  if (!prior) throw new NotFoundException('Fee item not found');
  if (prior.status !== 'current' || prior.version !== dto.expected_version) {
    throw versionConflict();
  }
  if (
    prior.organization_id !== dto.organization_id ||
    prior.cohort_grade_level_id !== dto.cohort_grade_level_id
  ) {
    throw new DomainException(
      ErrorCode.FINANCE_SCOPE_INVALID,
      'A supersede cannot move a fee item to another school or cohort',
    );
  }
  assertSameCurrency(prior.currency, dto.currency);
  // School and grade cannot move in a supersede, the year and currency are
  // the prior ones; the category is the one field of its kind that could.
  await assertPlaceAndKindMayChange(
    tx,
    tenantId,
    prior.item_key,
    prior.lineage_id,
    dto.category.trim().toLowerCase() === prior.category.toLowerCase()
      ? []
      : ['category'],
  );
  await assertFeeItemNotInUse(tx, {
    tenantId,
    organizationId: prior.organization_id,
    itemKey: prior.item_key,
  });
  await assertNoOverlap(
    tx,
    {
      tenantId,
      organizationId: prior.organization_id,
      academicYearId: prior.academic_year_id,
      termId: prior.term_id,
      cohortGradeLevelId: prior.cohort_grade_level_id,
    },
    { name: dto.name, category: dto.category, excludeItemKey: prior.item_key },
  );
  const now = new Date();
  const retired = await tx.finance_fee_items.updateMany({
    where: {
      id: prior.id,
      tenant_id: tenantId,
      organization_id: prior.organization_id,
      status: 'current',
      version: prior.version,
    },
    data: {
      status: 'superseded',
      superseded_by: actor.actorId,
      superseded_at: now,
      updated_at: now,
    },
  });
  if (retired.count !== 1) throw versionConflict();
  const row = await tx.finance_fee_items.create({
    data: {
      tenant_id: tenantId,
      organization_id: prior.organization_id,
      item_key: prior.item_key,
      lineage_id: prior.lineage_id,
      version: prior.version + 1,
      status: 'current',
      supersedes_id: prior.id,
      academic_year_id: prior.academic_year_id,
      term_id: prior.term_id,
      cohort_grade_level_id: prior.cohort_grade_level_id,
      name: dto.name.trim(),
      category: dto.category.trim(),
      amount: exactMoney(dto.amount),
      currency: prior.currency,
      due_rule: dto.due_rule,
      due_offset: dto.due_offset,
      intent_id: dto.intent_id,
      semantic_digest: digest,
      created_by: actor.actorId,
    },
  });
  await writeFinanceCollectionAudit(
    tx,
    {
      tenantId,
      actorId: actor.actorId,
      resourceType: 'FinanceFeeItem',
      resourceId: row.id,
      action: 'finance.fee.superseded',
    },
    {
      organizationId: prior.organization_id,
      operation: 'finance.fee_item.supersede',
      intentId: dto.intent_id,
    },
  );
  return toFeeItemResponse(row);
}
