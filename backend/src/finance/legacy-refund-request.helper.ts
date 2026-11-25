import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceRefundsLedgerService } from '../finance-adjustments/finance-refunds-ledger.service';
import type { FinanceLedgerRefundResponseDto } from '../finance-adjustments/dto/finance-refunds-ledger.dto';
import type { LegacyRefundBody } from './dto/legacy-refund-request.dto';
import {
  assertLegacyRefundCurrency,
  denyLegacyRefund,
  ledgerRefundRequest,
  legacyRefundDestination,
  legacyRefundHeadroom,
  legacyRefundIdentity,
  legacyRefundIntentId,
  legacyRefundReplay,
  legacyRefundSettlement,
  refundLeafScope,
  remainingRefundHeadroom,
  type LegacyRefundCaller,
  type LegacyRefundCapability,
} from './legacy-refund-delegation.helper';

/**
 * FR-029 part B request path: POST /finance/refunds and /refunds/full.
 *
 * Order is the contract: verified identity, then the leaf capability, then the
 * settlement identity link, then the ZERO_OR_ONE replay, and only then the
 * amount. A retried legacy key answers its committed fact even though the
 * headroom it spent is gone; a key reused with another request is refused.
 * `/full` never reads a client amount: it spends the settlement's ONE
 * remaining headroom and refuses at zero, never clamping.
 */
const CAPABILITY = 'finance.refund.request';

export interface LegacyRefundRequestDeps {
  prisma: PrismaService;
  ledger: Pick<FinanceRefundsLedgerService, 'request'>;
  capabilities: LegacyRefundCapability;
  logDenial: (operationId: string, reason: string) => void;
}

export async function requestLegacyRefund(
  deps: LegacyRefundRequestDeps,
  args: {
    caller: LegacyRefundCaller;
    body: LegacyRefundBody;
    operationKey: string;
    full: boolean;
  },
): Promise<FinanceLedgerRefundResponseDto> {
  const { body } = args;
  const { tenantId, actorId } = legacyRefundIdentity(args.caller);
  const scope = await refundLeafScope(deps.capabilities, {
    tenantId,
    actorId,
    capability: CAPABILITY,
    logDenial: (reason) => deps.logDenial(CAPABILITY, reason),
  });
  const settlement = await legacyRefundSettlement(deps.prisma, {
    tenantId,
    paymentId: body.payment_id,
    scope,
  });
  assertLegacyRefundCurrency(body, settlement.currency);
  const payment = await deps.prisma.payments.findFirst({
    where: { id: body.payment_id, tenant_id: tenantId, deleted_at: null },
    select: { payment_method: true },
  });
  if (!payment) denyLegacyRefund('legacy_payment_missing');
  const paymentMethod = payment.payment_method ?? '';
  const destinationKind = legacyRefundDestination(body, paymentMethod);
  const intentId = legacyRefundIntentId({
    tenantId,
    settlementId: settlement.settlementId,
    operationKey: args.operationKey,
  });
  const replay = await legacyRefundReplay(deps.prisma, {
    tenantId,
    scope,
    intentId,
    expected: {
      settlement_id: settlement.settlementId,
      currency: settlement.currency,
      reason: body.reason,
      destination_kind: destinationKind,
      destination_ref: body.destination_ref ?? null,
      custody_evidence_ref: body.custody_evidence_ref ?? null,
      evidence_ref: body.evidence_ref ?? null,
    },
  });
  if (replay) return replay;
  const amount = args.full
    ? remainingRefundHeadroom(
        await legacyRefundHeadroom(deps.prisma, {
          tenantId,
          scope,
          settlementId: settlement.settlementId,
        }),
      )
    : legacyRefundAmount(body);
  return deps.ledger.request(
    tenantId,
    scope,
    actorId,
    ledgerRefundRequest({
      tenantId,
      settlement,
      body,
      paymentMethod,
      amount,
      operationKey: args.operationKey,
    }),
  );
}

/** The client amount of a measured legacy refund (never of a full refund). */
function legacyRefundAmount(body: LegacyRefundBody): string {
  if (!('amount' in body)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'An amount is required for a measured refund request',
    );
  }
  return body.amount;
}
