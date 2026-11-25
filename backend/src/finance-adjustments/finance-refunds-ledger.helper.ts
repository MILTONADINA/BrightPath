import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { semanticDigest } from '../finance-collection/finance-collection-intent.helper';
import { ledgerPageLimit } from '../finance-collection/ledger/ledger.constants';
import {
  ledgerOrganizationWhere,
  loadLedgerSettlement,
  parseUnwindPlan,
  type LedgerUnwindLine,
} from '../finance-collection/ledger/ledger-headroom.helper';
import {
  appendReversalUnwinds,
  assertReversalConserves,
} from '../finance-collection/ledger/ledger-reversal.helper';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import {
  REFUND_DESTINATIONS,
  type FinanceLedgerRefundPageDto,
  type FinanceLedgerRefundRequestDto,
  type FinanceLedgerRefundResponseDto,
  type RefundDestination,
} from './dto/finance-refunds-ledger.dto';

/**
 * FR-029 / BP-PAYMENT-REFUND-001 helpers. A refund is one appended
 * `ledger_adjustments` fact of kind 'refund' against one conclusively settled
 * source, in that source's currency, naming where the value went. Nothing here
 * writes a settlement, allocation, obligation or legacy refund row.
 */

/** The refund names its destination before it is recorded, never at decision. */
export function assertRefundDestination(dto: {
  destination_kind: string;
  destination_ref?: string | null;
  custody_evidence_ref?: string | null;
}): void {
  if (
    !REFUND_DESTINATIONS.includes(dto.destination_kind as RefundDestination)
  ) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVENANCE_REQUIRED,
      'A refund destination must be cash or bank; provider and credit-note destinations are not admitted',
    );
  }
  if (dto.destination_kind === 'cash' && !dto.custody_evidence_ref?.trim()) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVENANCE_REQUIRED,
      'A cash refund must name its payout custody evidence before it is recorded',
    );
  }
  if (dto.destination_kind === 'bank' && !dto.destination_ref?.trim()) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVENANCE_REQUIRED,
      'A bank refund must name the destination account reference',
    );
  }
}

/**
 * A provider-settled capture is refundable only through the admitted provider
 * refund operation (its own catalogue operation, reservation and indeterminate
 * state). A manual ledger refund never carries a provider success state, so it
 * refuses the source outright.
 */
export function assertManualRefundSource(settlement: { origin: string }): void {
  if (settlement.origin === 'provider') {
    throw new DomainException(
      ErrorCode.FINANCE_PROVIDER_NOT_ADMITTED,
      'A provider-settled capture is refundable only through the admitted provider refund operation',
    );
  }
}

/** Semantic digest of one refund request; a changed field is a new intent. */
export function refundDigest(fields: {
  settlement_id: string;
  amount: string;
  currency: string;
  reason: string;
  destination_kind: string;
  destination_ref?: string | null;
  custody_evidence_ref?: string | null;
  evidence_ref?: string | null;
  unwind: LedgerUnwindLine[];
}): string {
  return semanticDigest('finance.refund.request', {
    settlement_id: fields.settlement_id,
    amount: fields.amount,
    currency: fields.currency,
    reason: fields.reason,
    destination_kind: fields.destination_kind,
    destination_ref: fields.destination_ref ?? null,
    custody_evidence_ref: fields.custody_evidence_ref ?? null,
    evidence_ref: fields.evidence_ref ?? null,
    unwind: JSON.stringify(
      fields.unwind.map((line) => [line.obligation_id, line.amount]),
    ),
  });
}

/** Semantic digest of one decision; a replay of another decision conflicts. */
export function refundDecisionDigest(
  refundId: string,
  decision: 'apply' | 'reject',
): string {
  return semanticDigest('finance.refund.decide', {
    refund_id: refundId,
    decision,
  });
}

/** Row for one manual refund request (requested; reserves its amount). */
export function manualRefundData(args: {
  tenantId: string;
  settlement: {
    id: string;
    organizationId: string;
    studentId: string;
    payerRef: string | null;
  };
  amount: Prisma.Decimal;
  dto: FinanceLedgerRefundRequestDto;
  plan: LedgerUnwindLine[];
  digest: string;
  actorId: string;
}): Prisma.ledger_adjustmentsUncheckedCreateInput {
  const s = args.settlement;
  return {
    tenant_id: args.tenantId,
    organization_id: s.organizationId,
    kind: 'refund',
    origin: 'manual',
    source_id: s.id,
    settlement_id: s.id,
    student_id: s.studentId,
    payer_ref: s.payerRef,
    amount: args.amount,
    currency: args.dto.currency,
    status: 'requested',
    reason: args.dto.reason,
    evidence_ref: args.dto.evidence_ref ?? null,
    destination_kind: args.dto.destination_kind,
    destination_ref: args.dto.destination_ref ?? null,
    custody_evidence_ref: args.dto.custody_evidence_ref ?? null,
    headroom_ref: `settlement:${s.id}`,
    unwind_plan: args.plan as unknown as Prisma.InputJsonValue,
    intent_id: args.dto.intent_id,
    semantic_digest: args.digest,
    requested_by: args.actorId,
  };
}

/**
 * Audit principal for the one audit fact written inside the refund's own
 * transaction (FR-004, INV-MONEY-018). The school is the source settlement's,
 * which the caller has already proven to be inside its scope.
 */
export function refundAuditPrincipal(args: {
  tenantId: string;
  organizationId: string;
  actorId: string;
  operationId: string;
}): FinanceAdjustmentsPrincipal {
  return {
    tenantId: args.tenantId,
    organizationId: args.organizationId,
    actorId: args.actorId,
    operationId: args.operationId,
  };
}

/** Wire shape of one refund fact: destination always travels with the money. */
export function toRefundResponse(row: {
  id: string;
  settlement_id: string | null;
  student_id: string;
  amount: Prisma.Decimal.Value;
  currency: string;
  status: string;
  destination_kind: string | null;
  destination_ref: string | null;
  custody_evidence_ref: string | null;
  requested_by: string | null;
  approved_by: string | null;
  version: number;
}): FinanceLedgerRefundResponseDto {
  return {
    id: row.id,
    kind: 'refund',
    origin: 'manual',
    settlement_id: row.settlement_id ?? '',
    student_id: row.student_id,
    amount: new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
    status: row.status,
    destination_kind: row.destination_kind as RefundDestination,
    destination_ref: row.destination_ref,
    custody_evidence_ref: row.custody_evidence_ref,
    requested_by: row.requested_by,
    approved_by: row.approved_by,
    version: row.version,
    is_payment: false,
  };
}

/** One audit fact inside the refund's transaction (FR-004, INV-MONEY-018). */
export async function writeRefundAudit(
  tx: Prisma.TransactionClient,
  fact: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    operationId: string;
    action: string;
    resourceId: string;
    intentId: string;
  },
): Promise<void> {
  await writeFinanceAdjustmentsAudit(
    tx,
    refundAuditPrincipal({
      tenantId: fact.tenantId,
      organizationId: fact.organizationId,
      actorId: fact.actorId,
      operationId: fact.operationId,
    }),
    fact.action,
    'ledger_refund',
    fact.resourceId,
    fact.intentId,
  );
}

/**
 * Applied decision: the settlement is re-read without this refund, the planned
 * unwinds must still conserve, and they are appended in the caller's
 * transaction before the status transition commits.
 */
export async function applyRefundDecision(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    scope: ActorOrganizationScope;
    refund: {
      id: string;
      settlement_id: string | null;
      amount: Prisma.Decimal.Value;
      unwind_plan: unknown;
    };
    actorId: string;
    decisionIntentId: string;
    decisionDigest: string;
  },
): Promise<void> {
  const settlement = await loadLedgerSettlement(tx, {
    tenantId: args.tenantId,
    settlementId: args.refund.settlement_id ?? '',
    scope: args.scope,
    excludeAdjustmentId: args.refund.id,
  });
  const plan = parseUnwindPlan(args.refund.unwind_plan);
  await assertReversalConserves(tx, {
    tenantId: args.tenantId,
    settlement,
    amount: new Prisma.Decimal(args.refund.amount),
    plan,
  });
  await appendReversalUnwinds(tx, {
    tenantId: args.tenantId,
    settlement,
    reversalId: args.refund.id,
    decisionIntentId: args.decisionIntentId,
    decisionDigest: args.decisionDigest,
    actorId: args.actorId,
    plan,
  });
}

/**
 * Bounded cursor page (≤ 100) of refund facts in the caller's schools with
 * declared completeness. Filtering can never silently truncate a cohort: the
 * page says whether it is complete (FR-002, FR-012).
 */
export async function listRefundFacts(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: { status?: string; cursor?: string; limit?: number },
): Promise<FinanceLedgerRefundPageDto> {
  const limit = ledgerPageLimit(query.limit);
  const rows = await prisma.ledger_adjustments.findMany({
    where: {
      tenant_id: tenantId,
      kind: 'refund',
      ...ledgerOrganizationWhere(scope),
      ...(query.status ? { status: query.status } : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    data: page.map(toRefundResponse),
    next_cursor: hasMore ? page[page.length - 1].id : null,
    complete: !hasMore,
  };
}
