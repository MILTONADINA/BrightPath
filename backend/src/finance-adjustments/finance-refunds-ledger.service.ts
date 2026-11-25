import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { lockFinanceTenantWriter } from '../finance/finance-exact-relation-guard.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertDistinctActor,
  assertSameCurrency,
  assertSameIntent,
  exactMoney,
} from '../finance-collection/finance-collection-intent.helper';
import {
  claimAdjustmentDecision,
  findAdjustmentByIntent,
  loadAdjustment,
} from '../finance-collection/ledger/ledger-adjustment.helper';
import {
  assertConclusiveSettlement,
  loadLedgerSettlement,
  parseUnwindPlan,
  rethrowLedgerConstraint,
} from '../finance-collection/ledger/ledger-headroom.helper';
import {
  appendReversalUnwinds,
  assertReversalConserves,
  normalizeUnwindPlan,
} from '../finance-collection/ledger/ledger-reversal.helper';
import type {
  FinanceLedgerRefundDecisionDto,
  FinanceLedgerRefundListQueryDto,
  FinanceLedgerRefundPageDto,
  FinanceLedgerRefundRequestDto,
  FinanceLedgerRefundResponseDto,
} from './dto/finance-refunds-ledger.dto';
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import {
  assertManualRefundSource,
  assertRefundDestination,
  listRefundFacts,
  manualRefundData,
  refundAuditPrincipal,
  refundDecisionDigest,
  refundDigest,
  toRefundResponse,
} from './finance-refunds-ledger.helper';

/**
 * FR-029 / BP-PAYMENT-REFUND-001 (INV-MONEY-014, INV-MONEY-016..018, INV-MONEY-023):
 * the ledger refund operation. A refund is ONE appended `ledger_adjustments`
 * fact of kind 'refund' against exactly one conclusively captured or manually
 * recorded `collection_settlements` row in the same tenant and leaf school.
 *
 * - The headroom it spends is the ledger's SINGLE settlement headroom
 *   (`loadLedgerSettlement`): settled amount minus net allocation minus every
 *   applied refund AND reversal minus pending returns net of their planned
 *   unwinds minus legacy holds. There is no second, refund-only model; an
 *   amount above what remains is refused, never clamped.
 * - A refund that consumes already-allocated value must name the allocations
 *   it releases; approval appends exactly those unwind facts in the same
 *   transaction (`assertReversalConserves`, `appendReversalUnwinds`).
 * - The requester and the decider are different actors; no amount threshold,
 *   role label or split request waives that (FR-024, BLUEPRINT 9.5).
 * - The settlement, allocation, obligation and every prior refund are only
 *   read, never edited or deleted. The fact's single decision transition, its
 *   frozen destination columns and its append-only rule are enforced again by
 *   the database trigger.
 * - A provider-settled capture is refused here: only an admitted provider
 *   refund operation with its own reservation and indeterminate state may
 *   refund it, so a manual refund never carries a provider success state.
 */
@Injectable()
export class FinanceRefundsLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async request(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceLedgerRefundRequestDto,
  ): Promise<FinanceLedgerRefundResponseDto> {
    const amount = exactMoney(dto.amount);
    assertRefundDestination(dto);
    const plan = normalizeUnwindPlan(dto.unwind);
    const digest = refundDigest({ ...dto, unwind: plan });
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, tenantId);
        const replay = await findAdjustmentByIntent(
          tx,
          tenantId,
          scope,
          dto.intent_id,
        );
        if (replay) {
          assertSameIntent(replay.semantic_digest, digest);
          return toRefundResponse(replay);
        }
        const settlement = await loadLedgerSettlement(tx, {
          tenantId,
          settlementId: dto.settlement_id,
          scope,
        });
        assertConclusiveSettlement(settlement);
        assertManualRefundSource(settlement);
        assertSameCurrency(settlement.currency, dto.currency);
        await assertReversalConserves(tx, {
          tenantId,
          settlement,
          amount,
          plan,
        });
        const row = await tx.ledger_adjustments.create({
          data: manualRefundData({
            tenantId,
            settlement,
            amount,
            dto,
            plan,
            digest,
            actorId,
          }),
        });
        await this.audit(
          tx,
          tenantId,
          row.organization_id,
          actorId,
          'finance.refund.request',
          'finance.refund.requested',
          row.id,
          dto.intent_id,
        );
        return toRefundResponse(row);
      });
    } catch (error) {
      return rethrowLedgerConstraint(error);
    }
  }

  async decide(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceLedgerRefundDecisionDto,
  ): Promise<FinanceLedgerRefundResponseDto> {
    const digest = refundDecisionDigest(id, dto.decision);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, tenantId);
        const refund = await loadAdjustment(tx, tenantId, scope, id, 'refund');
        if (refund.decision_intent_id === dto.intent_id) {
          assertSameIntent(refund.decision_digest ?? '', digest);
          return toRefundResponse(refund);
        }
        if (refund.status !== 'requested') {
          throw new ConflictException('This refund has already been decided');
        }
        assertDistinctActor(refund.requested_by ?? '', actorId);
        const status = dto.decision === 'apply' ? 'applied' : 'rejected';
        if (status === 'applied') {
          const settlement = await loadLedgerSettlement(tx, {
            tenantId,
            settlementId: refund.settlement_id ?? '',
            scope,
            excludeAdjustmentId: refund.id,
          });
          const plan = parseUnwindPlan(refund.unwind_plan);
          await assertReversalConserves(tx, {
            tenantId,
            settlement,
            amount: new Prisma.Decimal(refund.amount),
            plan,
          });
          await appendReversalUnwinds(tx, {
            tenantId,
            settlement,
            reversalId: refund.id,
            decisionIntentId: dto.intent_id,
            decisionDigest: digest,
            actorId,
            plan,
          });
        }
        const decided = await claimAdjustmentDecision(tx, refund, {
          status,
          approverId: actorId,
          decisionIntentId: dto.intent_id,
          decisionDigest: digest,
        });
        await this.audit(
          tx,
          tenantId,
          refund.organization_id,
          actorId,
          'finance.refund.approve',
          `finance.refund.${status}`,
          refund.id,
          dto.intent_id,
        );
        return toRefundResponse(decided);
      });
    } catch (error) {
      return rethrowLedgerConstraint(error);
    }
  }

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceLedgerRefundListQueryDto,
  ): Promise<FinanceLedgerRefundPageDto> {
    return listRefundFacts(this.prisma, tenantId, scope, query);
  }

  /** The one audit fact, on the refund's own transaction (FR-004, INV-MONEY-018). */
  private audit(
    tx: Prisma.TransactionClient,
    tenantId: string,
    organizationId: string,
    actorId: string,
    operationId: string,
    action: string,
    resourceId: string,
    intentId: string,
  ): Promise<void> {
    return writeFinanceAdjustmentsAudit(
      tx,
      refundAuditPrincipal({ tenantId, organizationId, actorId, operationId }),
      action,
      'ledger_refund',
      resourceId,
      intentId,
    );
  }
}
