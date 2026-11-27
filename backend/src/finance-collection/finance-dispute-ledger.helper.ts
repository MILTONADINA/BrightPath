import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from '../finance/finance-organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { semanticDigest } from './finance-collection-intent.helper';
import { loadLedgerSettlement } from './ledger/ledger-headroom.helper';
import type {
  FinanceDisputeListQueryDto,
  FinanceDisputeOpenDto,
  FinanceDisputeResolveDto,
  FinanceDisputeResponseDto,
} from './dto/finance-dispute.dto';

type Tx = Prisma.TransactionClient;

/** Settled payment states that can be disputed. */
const SETTLED_PAYMENT_STATUSES = ['completed', 'paid'];
/** Refund states that still hold or consumed refundable value. */
const LIVE_REFUND_STATUSES = ['pending', 'approved', 'processed', 'completed'];

export interface DisputedSettlement {
  id: string;
  studentId: string;
  organizationId: string;
  currency: string | null;
  headroom: Prisma.Decimal;
}

/**
 * Load one settled payment in scope and its exact dispute headroom:
 * amount − live refunds − disputes still open or upheld. The payment row is
 * read only; a dispute never edits settlement truth (FR-024).
 */
export async function loadDisputedSettlement(
  tx: Tx,
  args: {
    tenantId: string;
    paymentId: string;
    scope: ActorOrganizationScope;
  },
): Promise<DisputedSettlement> {
  const payment = await tx.payments.findFirst({
    where: {
      id: args.paymentId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(args.scope, args.tenantId),
    },
    select: {
      id: true,
      student_id: true,
      amount: true,
      currency: true,
      status: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!payment) throw new NotFoundException('Settlement not found');
  if (!SETTLED_PAYMENT_STATUSES.includes(payment.status)) {
    throw new UnprocessableEntityException(
      'Only a settled payment can be disputed',
    );
  }
  const organizationId = payment.students?.organization_id;
  if (!organizationId) {
    throw new UnprocessableEntityException(
      'The settlement has no school; it cannot be disputed until corrected',
    );
  }
  const [refunded, disputed] = await Promise.all([
    tx.refunds.aggregate({
      where: {
        tenant_id: args.tenantId,
        payment_id: payment.id,
        deleted_at: null,
        status: { in: LIVE_REFUND_STATUSES },
      },
      _sum: { amount: true },
    }),
    tx.finance_payment_disputes.aggregate({
      where: {
        tenant_id: args.tenantId,
        organization_id: organizationId,
        payment_id: payment.id,
        status: { in: ['open', 'upheld'] },
      },
      _sum: { amount: true },
    }),
  ]);
  let headroom = new Prisma.Decimal(payment.amount)
    .minus(refunded._sum.amount ?? 0)
    .minus(disputed._sum.amount ?? 0);
  // US-19.9: when the payment is the source of a ledger settlement, a dispute
  // also reserves against that settlement's one remaining headroom (after
  // allocations, ledger refunds/reversals, live refunds and other disputes).
  const linked = await tx.collection_settlements.findFirst({
    where: {
      tenant_id: args.tenantId,
      organization_id: organizationId,
      source_payment_id: payment.id,
    },
    select: { id: true },
  });
  if (linked) {
    const view = await loadLedgerSettlement(tx, {
      tenantId: args.tenantId,
      settlementId: linked.id,
      scope: { tenantWide: false, organizationIds: [organizationId] },
    });
    if (view.unallocated.lt(headroom)) headroom = view.unallocated;
  }
  return {
    id: payment.id,
    studentId: payment.student_id,
    organizationId,
    currency: payment.currency,
    headroom,
  };
}

export function toDisputeResponse(row: {
  id: string;
  payment_id: string;
  amount: Prisma.Decimal;
  currency: string;
  status: string;
  version: number;
  response_deadline: Date | null;
}): FinanceDisputeResponseDto {
  return {
    id: row.id,
    payment_id: row.payment_id,
    amount: new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
    status: row.status as FinanceDisputeResponseDto['status'],
    version: row.version,
    response_deadline: row.response_deadline
      ? row.response_deadline.toISOString().slice(0, 10)
      : null,
    settlement_unchanged: true,
  };
}

/** Append one versioned, identifier-only transition fact. */
export function appendDisputeEvent(
  tx: Tx,
  row: {
    tenant_id: string;
    organization_id: string;
    dispute_id: string;
    version: number;
    kind: string;
    actor_id: string;
    intent_id: string;
  },
) {
  return tx.finance_payment_dispute_events.create({ data: row });
}

/** Bounded cursor page (≤100) with declared completeness (FR-002). */
export async function listDisputes(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: FinanceDisputeListQueryDto,
) {
  const limit = Math.min(query.limit ?? 50, 100);
  const rows = await prisma.finance_payment_disputes.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: scope.organizationIds },
      ...(query.payment_id ? { payment_id: query.payment_id } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    data: page.map(toDisputeResponse),
    next_cursor: hasMore ? page[page.length - 1].id : null,
    complete: !hasMore,
  };
}

/** Semantic digest of an open request (FR-003). */
export function disputeOpenDigest(dto: FinanceDisputeOpenDto): string {
  return semanticDigest('finance.dispute.open', {
    payment_id: dto.payment_id,
    amount: dto.amount,
    currency: dto.currency,
    reason: dto.reason,
    response_deadline: dto.response_deadline,
  });
}

/** Semantic digest of a resolution request (FR-003). */
export function disputeResolveDigest(
  id: string,
  dto: FinanceDisputeResolveDto,
): string {
  return semanticDigest('finance.dispute.resolve', {
    dispute_id: id,
    outcome: dto.outcome,
    reason: dto.reason,
    expected_version: String(dto.expected_version),
  });
}
