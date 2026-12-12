import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { lockFinanceTenantWriter } from '../finance/finance-exact-relation-guard.helper';
import {
  assertDistinctActor,
  assertSameCurrency,
  assertSameIntent,
  assertWithinHeadroom,
  exactMoney,
  writeAdjustmentAudit,
} from './finance-collection-intent.helper';
import {
  appendDisputeEvent,
  disputeOpenDigest,
  disputeResolveDigest,
  listDisputes,
  loadDisputedSettlement,
  toDisputeResponse,
} from './finance-dispute-ledger.helper';
import type {
  FinanceDisputeListQueryDto,
  FinanceDisputeOpenDto,
  FinanceDisputeResolveDto,
} from './dto/finance-dispute.dto';

/**
 * FR-024 / US-19.9: open and resolve one payment dispute without altering
 * settlement truth. The payment row is never written; an open dispute holds
 * its exact amount against the payment's headroom; every transition bumps a
 * version and appends an event; resolver and opener are different actors;
 * audit commits in the same transaction (FR-004).
 */
@Injectable()
export class FinanceDisputeService {
  constructor(private readonly prisma: PrismaService) {}

  open(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceDisputeOpenDto,
  ) {
    const amount = exactMoney(dto.amount);
    const digest = disputeOpenDigest(dto);
    return this.prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, tenantId);
      const replay = await tx.finance_payment_disputes.findFirst({
        where: {
          tenant_id: tenantId,
          intent_id: dto.intent_id,
          organization_id: { in: scope.organizationIds },
        },
      });
      if (replay) {
        assertSameIntent(replay.semantic_digest, digest);
        return toDisputeResponse(replay);
      }
      const settlement = await loadDisputedSettlement(tx, {
        tenantId,
        paymentId: dto.payment_id,
        scope,
      });
      assertSameCurrency(settlement.currency, dto.currency);
      assertWithinHeadroom(settlement.headroom, amount);
      const row = await tx.finance_payment_disputes.create({
        data: {
          tenant_id: tenantId,
          organization_id: settlement.organizationId,
          payment_id: settlement.id,
          student_id: settlement.studentId,
          intent_id: dto.intent_id,
          semantic_digest: digest,
          amount,
          currency: dto.currency,
          reason: dto.reason,
          response_deadline: dto.response_deadline
            ? new Date(`${dto.response_deadline}T00:00:00.000Z`)
            : null,
          status: 'open',
          opened_by: actorId,
        },
      });
      await appendDisputeEvent(tx, {
        tenant_id: tenantId,
        organization_id: row.organization_id,
        dispute_id: row.id,
        version: row.version,
        kind: 'opened',
        actor_id: actorId,
        intent_id: dto.intent_id,
      });
      await writeAdjustmentAudit(tx, {
        tenantId,
        actorId,
        resourceType: 'FinancePaymentDispute',
        resourceId: row.id,
        action: 'finance.dispute.opened',
        organizationId: row.organization_id,
        operation: 'finance.dispute.open',
        intentId: dto.intent_id,
      });
      return toDisputeResponse(row);
    });
  }

  resolve(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceDisputeResolveDto,
  ) {
    const digest = disputeResolveDigest(id, dto);
    return this.prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, tenantId);
      const dispute = await tx.finance_payment_disputes.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          organization_id: { in: scope.organizationIds },
        },
      });
      if (!dispute) throw new NotFoundException('Dispute not found');
      if (dispute.resolution_intent_id === dto.intent_id) {
        assertSameIntent(dispute.resolution_digest ?? '', digest);
        return toDisputeResponse(dispute);
      }
      if (
        dispute.status !== 'open' ||
        dispute.version !== dto.expected_version
      ) {
        throw new ConflictException('This dispute changed; reload and retry');
      }
      if (dto.outcome !== 'withdrawn') {
        assertDistinctActor(dispute.opened_by, actorId);
      }
      const nextVersion = dispute.version + 1;
      const claimed = await tx.finance_payment_disputes.updateMany({
        where: {
          id: dispute.id,
          tenant_id: tenantId,
          organization_id: dispute.organization_id,
          status: 'open',
          version: dispute.version,
        },
        data: {
          status: dto.outcome,
          resolved_by: actorId,
          resolved_at: new Date(),
          resolution_intent_id: dto.intent_id,
          resolution_digest: digest,
          resolution_reason: dto.reason,
          version: nextVersion,
          updated_at: new Date(),
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('This dispute changed; reload and retry');
      }
      await appendDisputeEvent(tx, {
        tenant_id: tenantId,
        organization_id: dispute.organization_id,
        dispute_id: dispute.id,
        version: nextVersion,
        kind: dto.outcome,
        actor_id: actorId,
        intent_id: dto.intent_id,
      });
      await writeAdjustmentAudit(tx, {
        tenantId,
        actorId,
        resourceType: 'FinancePaymentDispute',
        resourceId: dispute.id,
        action: 'finance.dispute.resolved',
        organizationId: dispute.organization_id,
        operation: 'finance.dispute.resolve',
        intentId: dto.intent_id,
      });
      return toDisputeResponse({
        ...dispute,
        status: dto.outcome,
        version: nextVersion,
      });
    });
  }

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceDisputeListQueryDto,
  ) {
    return listDisputes(this.prisma, tenantId, scope, query);
  }
}
