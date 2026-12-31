import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  decodeListCursorSequence,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import { pageLimit } from '../fee-policy/finance-collection-audit.helper';
import type {
  FinanceObligationBatchResponseDto,
  FinanceObligationItemListQueryDto,
  FinanceObligationItemPageDto,
  FinanceObligationItemResponseDto,
} from './finance-obligation-batch.dto';

type Reader = Pick<
  Prisma.TransactionClient,
  'finance_obligation_batches' | 'finance_obligation_batch_items'
>;

export type BatchRow = {
  id: string;
  created_by: string;
  organization_id: string;
  fee_policy_version_id: string;
  academic_year_id: string;
  term_id: string | null;
  currency: string | null;
  issue_date: Date;
  due_date: Date;
  item_count: number;
  status: string;
};

/** A batch in the caller's schools, or the uniform not-found (FR-001). */
export async function loadScopedBatch(
  db: Reader,
  tenantId: string,
  scope: ActorOrganizationScope,
  batchId: string,
) {
  const batch = await db.finance_obligation_batches.findFirst({
    where: {
      id: batchId,
      tenant_id: tenantId,
      organization_id: { in: scope.organizationIds },
    },
  });
  if (!batch) throw new NotFoundException('Obligation batch not found');
  return batch;
}

export async function toBatchResponse(
  db: Reader & Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  batch: BatchRow,
): Promise<FinanceObligationBatchResponseDto> {
  const school = await db.organizations.findFirst({
    where: { tenant_id: tenantId, id: batch.organization_id },
    select: { name: true },
  });
  if (!school) throw new NotFoundException('Obligation batch not found');
  const grouped = await db.finance_obligation_batch_items.groupBy({
    by: ['outcome'],
    where: {
      tenant_id: tenantId,
      organization_id: batch.organization_id,
      batch_id: batch.id,
    },
    _count: { _all: true },
  });
  const counts = { pending: 0, issued: 0, refused: 0 };
  for (const row of grouped) {
    if (row.outcome in counts) {
      counts[row.outcome as keyof typeof counts] = row._count._all;
    }
  }
  return {
    id: batch.id,
    school_name: school.name,
    organization_id: batch.organization_id,
    fee_policy_version_id: batch.fee_policy_version_id,
    academic_year_id: batch.academic_year_id,
    term_id: batch.term_id,
    currency: batch.currency,
    issue_date: batch.issue_date.toISOString().slice(0, 10),
    due_date: batch.due_date.toISOString().slice(0, 10),
    item_count: batch.item_count,
    status: batch.status,
    counts,
    settled: false,
  };
}

function toItemResponse(row: {
  id: string;
  sequence: number;
  item_intent_id: string;
  student_id: string;
  outcome: string;
  refusal_reason: string | null;
  already_billed_lines: string[];
  invoice_id: string | null;
  amount: Prisma.Decimal | null;
  currency: string | null;
}): FinanceObligationItemResponseDto {
  return {
    id: row.id,
    sequence: row.sequence,
    item_intent_id: row.item_intent_id,
    student_id: row.student_id,
    outcome: row.outcome as FinanceObligationItemResponseDto['outcome'],
    refusal_reason:
      row.refusal_reason as FinanceObligationItemResponseDto['refusal_reason'],
    already_billed_lines: row.already_billed_lines,
    invoice_id: row.invoice_id,
    amount:
      row.amount === null ? null : new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
  };
}

/**
 * Keyset page (≤100) of one batch's items by sequence with declared
 * completeness; `outcome=pending` is the list of unfinished items a resumed
 * batch still has to decide (BP-BLUEPRINT-0254-R01-AC-001).
 */
export async function listBatchItems(
  db: Reader,
  tenantId: string,
  batch: { id: string; organization_id: string },
  query: FinanceObligationItemListQueryDto,
): Promise<FinanceObligationItemPageDto> {
  const limit = pageLimit(query.limit);
  const binding = {
    endpoint: 'GET /finance/obligation-batches/:id/items',
    keyKind: 'sequence' as const,
    filter: { batch_id: batch.id, outcome: query.outcome },
    tenantId,
    schoolIds: [batch.organization_id],
  };
  const after = decodeListCursorSequence(query.cursor, binding);
  const rows = await db.finance_obligation_batch_items.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: batch.organization_id,
      batch_id: batch.id,
      ...(query.outcome ? { outcome: query.outcome } : {}),
      ...(after !== undefined ? { sequence: { gt: after } } : {}),
    },
    orderBy: { sequence: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    data: page.map(toItemResponse),
    next_cursor: hasMore
      ? encodeListCursor(page[page.length - 1].sequence, binding)
      : null,
    complete: !hasMore,
  };
}
