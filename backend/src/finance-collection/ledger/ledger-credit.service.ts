import { ConflictException, Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertDistinctActor,
  assertSameCurrency,
  assertSameIntent,
  assertWithinHeadroom,
  exactMoney,
  semanticDigest,
} from '../finance-collection-intent.helper';
import type {
  FinanceLedgerAdjustmentDecisionDto,
  FinanceLedgerAdjustmentListQueryDto,
  FinanceLedgerCreditRequestDto,
} from './dto/ledger-credit.dto';
import {
  claimAdjustmentDecision,
  findAdjustmentByIntent,
  listAdjustments,
  loadAdjustment,
  toAdjustmentResponse,
} from './ledger-adjustment.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import {
  assertSamePayer,
  loadLedgerObligation,
  rethrowLedgerConstraint,
} from './ledger-headroom.helper';

/**
 * FR-018 / US-19.5: an exact credit is a distinct ledger_adjustments fact
 * (kind=credit). It never increments invoices.amount_paid or touches a
 * payment, so it cannot impersonate settlement. Excess, cross-currency and
 * cross-payer credit is refused against the one headroom shared with
 * allocation and waiver; a correction after partial settlement appends a
 * linked credit (correction_of) and leaves the old invoice and payment as
 * they were. Requester and approver are different actors.
 */
@Injectable()
export class FinanceLedgerCreditService {
  constructor(private readonly prisma: PrismaService) {}

  async request(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceLedgerCreditRequestDto,
  ) {
    const amount = exactMoney(dto.amount);
    const digest = semanticDigest('finance.credit.request', {
      obligation_id: dto.obligation_id,
      amount: dto.amount,
      currency: dto.currency,
      payer_ref: dto.payer_ref ?? null,
      reason: dto.reason,
      correction_of: dto.correction_of ?? null,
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
        const obligation = await loadLedgerObligation(tx, {
          tenantId,
          obligationId: dto.obligation_id,
          scope,
        });
        assertSameCurrency(obligation.currency, dto.currency);
        assertSamePayer(obligation.payerRef, dto.payer_ref);
        assertWithinHeadroom(obligation.headroom, amount);
        const row = await tx.ledger_adjustments.create({
          data: {
            tenant_id: tenantId,
            organization_id: obligation.organizationId,
            kind: 'credit',
            origin: 'manual',
            obligation_id: obligation.id,
            student_id: obligation.studentId,
            payer_ref: dto.payer_ref ?? null,
            amount,
            currency: dto.currency,
            status: 'requested',
            reason: dto.reason,
            correction_of: dto.correction_of ?? null,
            headroom_ref: `obligation:${obligation.id}`,
            intent_id: dto.intent_id,
            semantic_digest: digest,
            requested_by: actorId,
          },
        });
        await writeLedgerAudit(tx, {
          tenantId,
          actorId,
          resourceType: 'LedgerCredit',
          resourceId: row.id,
          action: 'finance.credit.requested',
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
    const digest = semanticDigest('finance.credit.decide', {
      credit_id: id,
      decision: dto.decision,
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, tenantId);
        const credit = await loadAdjustment(tx, tenantId, scope, id, 'credit');
        if (credit.decision_intent_id === dto.intent_id) {
          assertSameIntent(credit.decision_digest ?? '', digest);
          return toAdjustmentResponse(credit);
        }
        if (credit.status !== 'requested') {
          throw new ConflictException('This credit has already been decided');
        }
        assertDistinctActor(credit.requested_by ?? '', actorId);
        if (dto.decision === 'apply') {
          const obligation = await loadLedgerObligation(tx, {
            tenantId,
            obligationId: credit.obligation_id ?? '',
            scope,
            excludeAdjustmentId: credit.id,
          });
          assertSameCurrency(obligation.currency, credit.currency);
          assertSamePayer(obligation.payerRef, credit.payer_ref);
          assertWithinHeadroom(obligation.headroom, credit.amount);
        }
        const status = dto.decision === 'apply' ? 'applied' : 'rejected';
        const decided = await claimAdjustmentDecision(tx, credit, {
          status,
          approverId: actorId,
          decisionIntentId: dto.intent_id,
          decisionDigest: digest,
        });
        await writeLedgerAudit(tx, {
          tenantId,
          actorId,
          resourceType: 'LedgerCredit',
          resourceId: credit.id,
          action: `finance.credit.${status}`,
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
    return listAdjustments(this.prisma, tenantId, scope, 'credit', query);
  }
}
