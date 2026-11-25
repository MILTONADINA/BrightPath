import { createHash } from 'node:crypto';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { LedgerSettlementView } from '../finance-collection/ledger/ledger-headroom.helper';
import { loadLedgerSettlement } from '../finance-collection/ledger/ledger-headroom.helper';
import { findLegacyPaymentSettlement } from './legacy-reconciliation-allocation.helper';
import { disabledOperation } from '../finance-adjustments/legacy/legacy-finance-writer.guard';
import { toRefundResponse } from '../finance-adjustments/finance-refunds-ledger.helper';
import type {
  FinanceLedgerRefundRequestDto,
  FinanceLedgerRefundResponseDto,
} from '../finance-adjustments/dto/finance-refunds-ledger.dto';
import type { LegacyRefundBody } from './dto/legacy-refund-request.dto';

/**
 * FR-029 legacy refund adapter helpers.
 *
 * The legacy routes name a `payments` row; the ledger names one
 * `collection_settlements` row. `collection_settlements.source_payment_id` is
 * the established identity link (the same one refund-approval-headroom and the
 * delegated reconciliation writers read), so a payment with no linked
 * settlement has no authoritative ledger value and the route refuses instead
 * of inventing one. Nothing here writes `payments`, `refunds`, `invoices` or
 * any other legacy money row.
 */

const logger = new Logger('FinanceAdjustmentsDenial');

/** The two closed refund capabilities, as the ledger operation declares them. */
export type LegacyRefundCapabilityId =
  'finance.refund.request' | 'finance.refund.approve';

/** Live capability source: the leaf schools where the actor holds it. */
export interface LegacyRefundCapability {
  organizationsWith(
    tenantId: string,
    actorId: string,
    capability: LegacyRefundCapabilityId,
  ): Promise<string[]>;
}

/** The verified JWT caller of a legacy refund route (never a body field). */
export interface LegacyRefundCaller {
  user?: { sub?: string; tenant_id?: string };
}

/** Refund fact lookup surface (a Prisma delegate), narrowed to what it reads. */
export interface LegacyRefundFactLookup {
  ledger_adjustments: Pick<PrismaService['ledger_adjustments'], 'findFirst'>;
}

/** Actor and tenant of the verified principal, or a refusal. */
export function legacyRefundIdentity(caller: LegacyRefundCaller): {
  tenantId: string;
  actorId: string;
} {
  const tenantId = caller.user?.tenant_id;
  const actorId = caller.user?.sub;
  if (!tenantId || !actorId) throw refundForbidden();
  return { tenantId, actorId };
}

export function refundForbidden(): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_CAPABILITY_DENIED,
    'Not permitted',
  );
}

/**
 * The leaf schools where the actor holds the capability, from the grant store
 * only (ADR-006, OWNER-GRANT-001). None is a denial; a tenant-wide scope is
 * never substituted for an explicit school list.
 */
export async function refundLeafScope(
  capabilities: LegacyRefundCapability,
  args: {
    tenantId: string;
    actorId: string;
    capability: LegacyRefundCapabilityId;
    logDenial: (reason: string) => void;
  },
): Promise<ActorOrganizationScope> {
  const schools = await capabilities.organizationsWith(
    args.tenantId,
    args.actorId,
    args.capability,
  );
  if (schools.length === 0) {
    args.logDenial('capability_missing');
    throw refundForbidden();
  }
  return { tenantWide: false, organizationIds: [...schools] };
}

/** Identifier-free refusal with the registered disabled response (FR-001). */
export function denyLegacyRefund(reason: string): never {
  logger.warn(
    JSON.stringify({
      event: 'finance.access.denied',
      operationId: 'finance.refund.request',
      reason,
    }),
  );
  throw disabledOperation();
}

/**
 * The legacy rail maps onto the ledger's closed cash | bank destination. The
 * legacy route defaulted the method from the source payment; a provider or
 * credit-note destination is not admitted (FR-029, INV-MONEY-014).
 */
export function refundDestinationKind(method: string): 'cash' | 'bank' {
  const value = method.trim().toLowerCase();
  if (value === 'cash') return 'cash';
  if (value === 'bank_transfer') return 'bank';
  throw new DomainException(
    ErrorCode.FINANCE_PROVIDER_NOT_ADMITTED,
    'Only cash and bank-transfer value can be refunded through a manual ledger refund; a provider refund needs the provider operation',
  );
}

/**
 * Deterministic intent id for one legacy refund operation. The legacy route
 * carries a client idempotency key, not a UUID intent, so the ledger intent is
 * derived from (tenant, settlement, key): a retry replays the one committed
 * fact and the same key with a changed body is refused as a different request.
 */
export function legacyRefundIntentId(args: {
  tenantId: string;
  settlementId: string;
  operationKey: string;
}): string {
  return digestUuid('finance.refund.request', [
    args.tenantId,
    args.settlementId,
    args.operationKey,
  ]);
}

/** One decision per (refund, decision); a retry replays, a second differs. */
export function legacyRefundDecisionIntentId(
  refundId: string,
  decision: 'apply' | 'reject',
): string {
  return digestUuid('finance.refund.decide', [refundId, decision]);
}

function digestUuid(namespace: string, parts: string[]): string {
  const digest = createHash('sha256')
    .update(JSON.stringify([namespace, ...parts]))
    .digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

/** A client-supplied currency must be the source settlement's own currency. */
export function assertLegacyRefundCurrency(
  body: LegacyRefundBody,
  currency: string,
): void {
  if (body.currency && body.currency !== currency) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_MISMATCH,
      'The currency does not match the source settlement',
    );
  }
}

/** The mapped destination of one legacy body; refusal is final. */
export function legacyRefundDestination(
  body: LegacyRefundBody,
  paymentMethod: string,
): 'cash' | 'bank' {
  return refundDestinationKind(body.refund_method ?? paymentMethod);
}

/**
 * Build the ledger request from the legacy body: the settlement's own currency
 * and id, the server-determined amount, and the destination the legacy rail
 * names. A client currency that is not the settlement's is refused; an unwind
 * plan is never inferred from it.
 */
export function ledgerRefundRequest(args: {
  tenantId: string;
  settlement: { settlementId: string; currency: string };
  body: LegacyRefundBody;
  paymentMethod: string;
  amount: string;
  operationKey: string;
}): FinanceLedgerRefundRequestDto {
  const { body, settlement } = args;
  assertLegacyRefundCurrency(body, settlement.currency);
  return {
    intent_id: legacyRefundIntentId({
      tenantId: args.tenantId,
      settlementId: settlement.settlementId,
      operationKey: args.operationKey,
    }),
    settlement_id: settlement.settlementId,
    amount: args.amount,
    currency: settlement.currency,
    reason: body.reason,
    destination_kind: legacyRefundDestination(body, args.paymentMethod),
    ...(body.destination_ref ? { destination_ref: body.destination_ref } : {}),
    ...(body.custody_evidence_ref
      ? { custody_evidence_ref: body.custody_evidence_ref }
      : {}),
    ...(body.evidence_ref ? { evidence_ref: body.evidence_ref } : {}),
  };
}

/** The ledger settlement carrying this legacy payment, or a refusal. */
export async function legacyRefundSettlement(
  prisma: Pick<PrismaService, 'collection_settlements'>,
  args: {
    tenantId: string;
    paymentId: string;
    scope: ActorOrganizationScope;
  },
): Promise<{ settlementId: string; currency: string }> {
  const settlement = await findLegacyPaymentSettlement(prisma, args);
  if (!settlement) denyLegacyRefund('legacy_settlement_unmapped');
  return {
    settlementId: settlement.settlementId,
    currency: settlement.currency,
  };
}

/** Read one settlement's headroom in a read-only transaction. */
export function legacyRefundHeadroom(
  prisma: Pick<PrismaService, '$transaction'>,
  args: {
    tenantId: string;
    scope: ActorOrganizationScope;
    settlementId: string;
  },
): Promise<LedgerSettlementView> {
  return prisma.$transaction((tx) =>
    loadLedgerSettlement(tx, {
      tenantId: args.tenantId,
      settlementId: args.settlementId,
      scope: args.scope,
    }),
  );
}

/**
 * FR-029 `/refunds/full`: the amount is the settlement's ONE remaining headroom
 * (settled amount minus applied refunds and reversals minus every pending
 * return's reservation). Zero or negative headroom is refused, never clamped,
 * and the ledger re-runs the same compare-and-set inside its own transaction.
 */
export function remainingRefundHeadroom(view: {
  amount: Prisma.Decimal;
  returned: Prisma.Decimal;
  reserved: Prisma.Decimal;
}): string {
  const remaining = view.amount.minus(view.returned).minus(view.reserved);
  if (remaining.lessThanOrEqualTo(0)) {
    throw new DomainException(
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      'The source settlement has no remaining refundable headroom',
    );
  }
  return remaining.toFixed(2);
}

/**
 * ZERO_OR_ONE replay of one legacy request intent. The legacy key, not a body
 * field, is the operation identity, so a retry after the money moved must
 * answer with the committed fact (the headroom it spent is now zero). A key
 * reused with a different request is refused, never replayed onto new money.
 */
export async function legacyRefundReplay(
  prisma: LegacyRefundFactLookup,
  args: {
    tenantId: string;
    scope: ActorOrganizationScope;
    intentId: string;
    expected: {
      settlement_id: string;
      currency: string;
      reason: string;
      destination_kind: string;
      destination_ref: string | null;
      custody_evidence_ref: string | null;
      evidence_ref: string | null;
    };
  },
): Promise<FinanceLedgerRefundResponseDto | null> {
  const row = await prisma.ledger_adjustments.findFirst({
    where: {
      tenant_id: args.tenantId,
      intent_id: args.intentId,
      kind: 'refund',
      ...(args.scope.tenantWide
        ? {}
        : { organization_id: { in: args.scope.organizationIds } }),
    },
  });
  if (!row) return null;
  const e = args.expected;
  const same =
    row.settlement_id === e.settlement_id &&
    row.currency === e.currency &&
    row.reason === e.reason &&
    row.destination_kind === e.destination_kind &&
    row.destination_ref === e.destination_ref &&
    row.custody_evidence_ref === e.custody_evidence_ref &&
    row.evidence_ref === e.evidence_ref;
  if (!same) {
    throw new DomainException(
      ErrorCode.FINANCE_INTENT_REUSED,
      'This refund key was already used for a different refund request',
    );
  }
  return toRefundResponse(row);
}

/**
 * FR-029 `/refunds/:id/process`: confirm an ALREADY-APPLIED ledger refund. It
 * is a read: it never transitions `requested -> applied`, never appends an
 * unwind and never writes the legacy `refunds` row.
 */
export async function confirmAppliedRefund(
  prisma: LegacyRefundFactLookup,
  args: {
    id: string;
    tenantId: string;
    scope: ActorOrganizationScope;
  },
): Promise<FinanceLedgerRefundResponseDto> {
  const row = await prisma.ledger_adjustments.findFirst({
    where: {
      id: args.id,
      tenant_id: args.tenantId,
      kind: 'refund',
      ...(args.scope.tenantWide
        ? {}
        : { organization_id: { in: args.scope.organizationIds } }),
    },
  });
  if (!row) throw new NotFoundException('Refund not found');
  if (row.status !== 'applied') {
    throw new ConflictException('This refund is not applied to the ledger');
  }
  return toRefundResponse(row);
}
