import { LIVE_KEYSET } from '../../common/dto/keyset-list-mode.dto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { pageLimit } from './finance-collection-audit.helper';
import type {
  FinanceFeeItemListQueryDto,
  FinanceFeeItemResponseDto,
} from './finance-fee-item.dto';
import { exactInsensitive } from '../../common/exact-identifier.helper';

type Tx = Prisma.TransactionClient;

const DUE_OFFSET_MAX: Record<string, number> = {
  day_of_month: 31,
  days_after_issue: 366,
};

/** Upper bound on one lineage's versions read for the in-use check. */
const LINEAGE_READ_CEILING = 1000;

export interface FeeItemScope {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
  termId: string | null;
  cohortGradeLevelId: string;
}

export function assertDueRule(rule: string, offset: number): void {
  const max = DUE_OFFSET_MAX[rule];
  if (
    max === undefined ||
    !Number.isInteger(offset) ||
    offset < 1 ||
    offset > max
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'due_offset is outside the range for due_rule',
    );
  }
}

/**
 * The academic year, term and cohort must belong to the tenant and the item's
 * own school (a tenant-wide grade level is allowed; a sibling school's is
 * not). A wrong school or cohort is refused, never widened (FR-014).
 */
export async function assertFeeItemScope(tx: Tx, scope: FeeItemScope) {
  const [year, term, grade] = await Promise.all([
    tx.academic_years.findFirst({
      where: { id: scope.academicYearId, tenant_id: scope.tenantId },
      select: { id: true },
    }),
    scope.termId
      ? tx.terms.findFirst({
          where: {
            id: scope.termId,
            tenant_id: scope.tenantId,
            academic_year_id: scope.academicYearId,
          },
          select: { id: true },
        })
      : Promise.resolve({ id: null }),
    tx.grade_levels.findFirst({
      where: {
        id: scope.cohortGradeLevelId,
        tenant_id: scope.tenantId,
        OR: [
          { organization_id: scope.organizationId },
          { organization_id: null },
        ],
      },
      select: { id: true },
    }),
  ]);
  if (!year || !term || !grade) {
    throw new DomainException(
      ErrorCode.FINANCE_SCOPE_INVALID,
      'The academic period or cohort is not in this school',
    );
  }
}

/**
 * Overlapping applicability (BP-FEE-ITEM-AC-001): another current item with
 * the same name and category for the same school, year and cohort whose term
 * equals this one, or where either side is year-wide, would charge the same
 * learner twice. It is refused; the lineage being superseded is excluded.
 */
export async function assertNoOverlap(
  tx: Tx,
  scope: FeeItemScope,
  identity: { name: string; category: string; excludeItemKey?: string },
) {
  const clash = await tx.finance_fee_items.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      academic_year_id: scope.academicYearId,
      cohort_grade_level_id: scope.cohortGradeLevelId,
      status: 'current',
      name: exactInsensitive(identity.name.trim()),
      category: exactInsensitive(identity.category.trim()),
      ...(scope.termId
        ? { OR: [{ term_id: scope.termId }, { term_id: null }] }
        : {}),
      ...(identity.excludeItemKey
        ? { item_key: { not: identity.excludeItemKey } }
        : {}),
    },
    select: { id: true },
  });
  if (clash) {
    throw new DomainException(
      ErrorCode.FINANCE_FEE_ITEM_OVERLAP,
      'Another current fee item already applies to this school, period and cohort',
    );
  }
}

/**
 * An item any version of which was the source of an issued obligation is in
 * use: superseding it would change the interpretation of issued obligations,
 * so it is refused with 409 (BP-FEE-ITEM-AC-001). An over-long lineage is
 * treated as in use (fail closed).
 */
export async function assertFeeItemNotInUse(
  tx: Tx,
  args: { tenantId: string; organizationId: string; itemKey: string },
) {
  const lineage = await tx.finance_fee_items.findMany({
    where: {
      tenant_id: args.tenantId,
      organization_id: args.organizationId,
      item_key: args.itemKey,
    },
    select: { id: true },
    orderBy: { version: 'asc' },
    take: LINEAGE_READ_CEILING,
  });
  const inUse =
    lineage.length >= LINEAGE_READ_CEILING ||
    (await tx.finance_obligation_batch_items.count({
      where: {
        tenant_id: args.tenantId,
        organization_id: args.organizationId,
        outcome: 'issued',
        source_fee_item_ids: { hasSome: lineage.map((row) => row.id) },
      },
    })) > 0;
  if (inUse) {
    throw new DomainException(
      ErrorCode.FINANCE_FEE_ITEM_IN_USE,
      'This fee item is referenced by an issued obligation and cannot change',
    );
  }
}

export function toFeeItemResponse(row: {
  id: string;
  item_key: string;
  version: number;
  status: string;
  supersedes_id: string | null;
  organization_id: string;
  academic_year_id: string;
  term_id: string | null;
  cohort_grade_level_id: string;
  name: string;
  category: string;
  amount: Prisma.Decimal;
  currency: string;
  due_rule: string;
  due_offset: number;
}): FinanceFeeItemResponseDto {
  return {
    id: row.id,
    item_key: row.item_key,
    version: row.version,
    status: row.status as FinanceFeeItemResponseDto['status'],
    supersedes_id: row.supersedes_id,
    organization_id: row.organization_id,
    academic_year_id: row.academic_year_id,
    term_id: row.term_id,
    cohort_grade_level_id: row.cohort_grade_level_id,
    name: row.name,
    category: row.category,
    amount: new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
    due_rule: row.due_rule as FinanceFeeItemResponseDto['due_rule'],
    due_offset: row.due_offset,
  };
}

/** Bounded cursor page (≤100) with declared completeness (FR-002). */
export async function listFeeItems(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: FinanceFeeItemListQueryDto,
) {
  const limit = pageLimit(query.limit);
  const schools = query.organization_id
    ? scope.organizationIds.filter((id) => id === query.organization_id)
    : scope.organizationIds;
  const binding = {
    endpoint: 'GET /finance/fee-items',
    keyKind: 'id' as const,
    filter: {
      organization_id: query.organization_id,
      academic_year_id: query.academic_year_id,
      status: query.status,
    },
    tenantId,
    schoolIds: schools,
  };
  const after = decodeListCursorId(query.cursor, binding);
  const rows = await prisma.finance_fee_items.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: schools },
      ...(query.academic_year_id
        ? { academic_year_id: query.academic_year_id }
        : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(after !== undefined ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    data: page.map(toFeeItemResponse),
    next_cursor: hasMore
      ? encodeListCursor(page[page.length - 1].id, binding)
      : null,
    complete: !hasMore,
    pagination: LIVE_KEYSET,
  };
}
