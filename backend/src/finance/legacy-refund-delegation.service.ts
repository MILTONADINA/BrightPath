import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { FinanceRefundsLedgerService } from '../finance-adjustments/finance-refunds-ledger.service';
import type { FinanceLedgerRefundResponseDto } from '../finance-adjustments/dto/finance-refunds-ledger.dto';
import {
  confirmAppliedRefund,
  legacyRefundDecisionIntentId,
  legacyRefundIdentity,
  refundLeafScope,
  type LegacyRefundCaller,
  type LegacyRefundCapability,
  type LegacyRefundCapabilityId,
} from './legacy-refund-delegation.helper';
import {
  requestLegacyRefund,
  type LegacyRefundRequestDeps,
} from './legacy-refund-request.helper';
import type {
  LegacyFullRefundRequestDto,
  LegacyRefundRequestDto,
} from './dto/legacy-refund-request.dto';

/** DI token for the live capability source (the role-grant store). */
export const LEGACY_REFUND_CAPABILITY = Symbol('LegacyRefundCapability');

export type { LegacyRefundCapability, LegacyRefundCapabilityId };

/**
 * FR-029 part B: the five DELEGATED legacy refund writers.
 *
 * The legacy handlers hold no feature-18 admission guard, so this service
 * reproduces the two server-side facts that guard would supply: the leaf
 * schools (ADR-006) where the actor currently holds the refund capability from
 * the grant store, and the operation-scoped scope. Every read carries the
 * tenant and leaf predicate explicitly because Prisma uses service_role and
 * bypasses RLS. The ledger service owns the one refund fact, its intent
 * idempotency, its headroom compare-and-set and the atomic audit write; this
 * service maps a legacy `payments` id onto the settlement's identity and never
 * writes `payments`, `refunds` or an invoice.
 *
 * A payment with no linked `collection_settlements` row (no
 * `source_payment_id`) has no authoritative ledger value, so the route answers
 * the registered disabled response instead of inventing a mapping. A client
 * currency that is not the settlement's is refused, and so is a provider or
 * credit-note destination: no provider refund operation is admitted.
 */
@Injectable()
export class LegacyRefundDelegationService {
  private readonly logger = new Logger('FinanceAdjustmentsDenial');

  constructor(
    private readonly prisma: PrismaService,
    private readonly refunds: FinanceRefundsLedgerService,
    @Inject(LEGACY_REFUND_CAPABILITY)
    private readonly capabilities: LegacyRefundCapability,
  ) {}

  /** POST /finance/refunds: a measured request of one settlement. */
  requestAmount(
    caller: LegacyRefundCaller,
    dto: LegacyRefundRequestDto,
    operationKey: string,
  ): Promise<FinanceLedgerRefundResponseDto> {
    return requestLegacyRefund(this.deps(), {
      caller,
      body: dto,
      operationKey,
      full: false,
    });
  }

  /**
   * POST /finance/refunds/full: the amount is the settlement's remaining
   * headroom, computed server-side. No client amount is read.
   */
  requestFull(
    caller: LegacyRefundCaller,
    dto: LegacyFullRefundRequestDto,
    operationKey: string,
  ): Promise<FinanceLedgerRefundResponseDto> {
    return requestLegacyRefund(this.deps(), {
      caller,
      body: dto,
      operationKey,
      full: true,
    });
  }

  /** POST /finance/refunds/:id/approve|reject: one ledger decision. */
  async decide(
    caller: LegacyRefundCaller,
    refundId: string,
    decision: 'apply' | 'reject',
  ): Promise<FinanceLedgerRefundResponseDto> {
    const { tenantId, actorId } = legacyRefundIdentity(caller);
    const scope = await this.scopeFor(
      tenantId,
      actorId,
      'finance.refund.approve',
    );
    return this.refunds.decide(refundId, tenantId, scope, actorId, {
      intent_id: legacyRefundDecisionIntentId(refundId, decision),
      decision,
    });
  }

  /**
   * POST /finance/refunds/:id/process: confirms an already-applied ledger
   * refund; it is a read and never performs the approval transition.
   */
  async confirm(
    caller: LegacyRefundCaller,
    refundId: string,
  ): Promise<FinanceLedgerRefundResponseDto> {
    const { tenantId, actorId } = legacyRefundIdentity(caller);
    const scope = await this.scopeFor(
      tenantId,
      actorId,
      'finance.refund.approve',
    );
    return confirmAppliedRefund(this.prisma, { id: refundId, tenantId, scope });
  }

  private deps(): LegacyRefundRequestDeps {
    return {
      prisma: this.prisma,
      ledger: this.refunds,
      capabilities: this.capabilities,
      logDenial: (operationId, reason) =>
        this.logger.warn(
          JSON.stringify({
            event: 'finance.access.denied',
            operationId,
            reason,
          }),
        ),
    };
  }

  private scopeFor(
    tenantId: string,
    actorId: string,
    capability: LegacyRefundCapabilityId,
  ): Promise<ActorOrganizationScope> {
    return refundLeafScope(this.capabilities, {
      tenantId,
      actorId,
      capability,
      logDenial: (reason) =>
        this.logger.warn(
          JSON.stringify({
            event: 'finance.access.denied',
            operationId: capability,
            reason,
          }),
        ),
    });
  }
}
