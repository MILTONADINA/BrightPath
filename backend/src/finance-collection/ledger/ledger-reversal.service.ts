import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertDistinctActor,
  assertSameCurrency,
  assertSameIntent,
  exactMoney,
  semanticDigest,
} from '../finance-collection-intent.helper';
import type {
  FinanceLedgerAdjustmentDecisionDto,
  FinanceLedgerAdjustmentListQueryDto,
} from './dto/ledger-credit.dto';
import type {
  FinanceLedgerReversalRequestDto,
} from './dto/ledger-reversal.dto';
import {
  claimAdjustmentDecision,
  findAdjustmentByIntent,
  listAdjustments,
  loadAdjustment,
  toAdjustmentResponse,
} from './ledger-adjustment.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import {
  assertConclusiveSettlement,
  loadLedgerSettlement,
  parseUnwindPlan,
  rethrowLedgerConstraint,
} from './ledger-headroom.helper';
import {
  appendReversalUnwinds,
  assertReversalConserves,
  manualReversalData,
  normalizeUnwindPlan,
  reversalDigest,
} from './ledger-reversal.helper';

/**
 * FR-028 / US-19.9: a manual reversal is a new ledger transition against its
 * source settlement (never edited), requested and approved by different
 * actors. Approval appends the planned allocation unwinds in the same
 * transaction, conserving captured value (see ledger-reversal.helper.ts).
 */
@Injectable()
export class FinanceLedgerReversalService {
  constructor(private readonly prisma: PrismaService) {}

  async request(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceLedgerReversalRequestDto,
  ) {
    const amount = exactMoney(dto.amount);
    const plan = normalizeUnwindPlan(dto.unwind);
    const digest = reversalDigest({
      settlement_id: dto.settlement_id,
      amount: dto.amount,
      currency: dto.currency,
      reason: dto.reason,
      unwind: plan,
      origin: 'manual',
    });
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
          return toAdjustmentResponse(replay);
        }
        const settlement = await loadLedgerSettlement(tx, {
          tenantId,
          settlementId: dto.settlement_id,
          scope,
        });
        assertConclusiveSettlement(settlement);
        assertSameCurrency(settlement.currency, dto.currency);
        await assertReversalConserves(tx, {
          tenantId,
          settlement,
          amount,
          plan,
        });
        const row = await tx.ledger_adjustments.create({
          data: manualReversalData({
            tenantId,
            settlement,
            amount,
            dto,
            plan,
            digest,
            actorId,
          }),
        });
        await writeLedgerAudit(tx, {
          tenantId,
          actorId,
          resourceType: 'LedgerReversal',
          resourceId: row.id,
          action: 'finance.reversal.requested',
        });
        return toAdjustmentResponse(row);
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
    dto: FinanceLedgerAdjustmentDecisionDto,
  ) {
    const digest = semanticDigest('finance.reversal.decide', {
      reversal_id: id,
      decision: dto.decision,
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, tenantId);
        const reversal = await loadAdjustment(
          tx,
          tenantId,
          scope,
          id,
          'reversal',
        );
        if (reversal.decision_intent_id === dto.intent_id) {
          assertSameIntent(reversal.decision_digest ?? '', digest);
          return toAdjustmentResponse(reversal);
        }
        if (reversal.status !== 'requested') {
          throw new ConflictException('This reversal has already been decided');
        }
        assertDistinctActor(reversal.requested_by ?? '', actorId);
        const status = dto.decision === 'apply' ? 'applied' : 'rejected';
        if (status === 'applied') {
          const settlement = await loadLedgerSettlement(tx, {
            tenantId,
            settlementId: reversal.settlement_id ?? '',
            scope,
            excludeAdjustmentId: reversal.id,
          });
          const plan = parseUnwindPlan(reversal.unwind_plan);
          await assertReversalConserves(tx, {
            tenantId,
            settlement,
            amount: new Prisma.Decimal(reversal.amount),
            plan,
          });
          await appendReversalUnwinds(tx, {
            tenantId,
            settlement,
            reversalId: reversal.id,
            decisionIntentId: dto.intent_id,
            decisionDigest: digest,
            actorId,
            plan,
          });
        }
        const decided = await claimAdjustmentDecision(tx, reversal, {
          status,
          approverId: actorId,
          decisionIntentId: dto.intent_id,
          decisionDigest: digest,
        });
        await writeLedgerAudit(tx, {
          tenantId,
          actorId,
          resourceType: 'LedgerReversal',
          resourceId: reversal.id,
          action: `finance.reversal.${status}`,
        });
        return toAdjustmentResponse(decided);
      });
    } catch (error) {
      return rethrowLedgerConstraint(error);
    }
  }

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceLedgerAdjustmentListQueryDto,
  ) {
    return listAdjustments(this.prisma, tenantId, scope, 'reversal', query);
  }
}
