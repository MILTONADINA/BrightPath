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
  semanticDigest,
  writeAdjustmentAudit,
} from './finance-collection-intent.helper';
import {
  listWaivers,
  loadWaiverObligation,
  toWaiverResponse,
} from './finance-waiver-ledger.helper';
import type {
  FinanceWaiverDecisionDto,
  FinanceWaiverListQueryDto,
  FinanceWaiverRequestDto,
} from './dto/finance-waiver.dto';

/**
 * FR-020 / US-19.5: an exact waiver is a distinct, append-only ledger
 * transition under its own policy reference, reason, headroom and authority.
 * Request and decision are separate actors; every write is serialised with
 * credits and payments by the tenant finance writer lock, and its audit fact
 * commits in the same transaction (FR-004).
 */
@Injectable()
export class FinanceWaiverService {
  constructor(private readonly prisma: PrismaService) {}

  request(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceWaiverRequestDto,
  ) {
    const amount = exactMoney(dto.amount);
    const digest = semanticDigest('finance.waiver.request', {
      invoice_id: dto.invoice_id,
      amount: dto.amount,
      currency: dto.currency,
      reason: dto.reason,
      policy_reference: dto.policy_reference,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, tenantId);
      const replay = await tx.finance_waivers.findFirst({
        where: {
          tenant_id: tenantId,
          intent_id: dto.intent_id,
          organization_id: { in: scope.organizationIds },
        },
      });
      if (replay) {
        assertSameIntent(replay.semantic_digest, digest);
        return toWaiverResponse(replay);
      }
      const obligation = await loadWaiverObligation(tx, {
        tenantId,
        invoiceId: dto.invoice_id,
        scope,
        includeRequested: true,
      });
      assertSameCurrency(obligation.currency, dto.currency);
      assertWithinHeadroom(obligation.headroom, amount);
      const row = await tx.finance_waivers.create({
        data: {
          tenant_id: tenantId,
          organization_id: obligation.organizationId,
          invoice_id: obligation.id,
          student_id: obligation.studentId,
          intent_id: dto.intent_id,
          semantic_digest: digest,
          amount,
          currency: dto.currency,
          reason: dto.reason,
          policy_reference: dto.policy_reference,
          status: 'requested',
          requested_by: actorId,
        },
      });
      await writeAdjustmentAudit(tx, {
        tenantId,
        actorId,
        resourceType: 'FinanceWaiver',
        resourceId: row.id,
        action: 'finance.waiver.requested',
        organizationId: row.organization_id,
        operation: 'finance.waiver.request',
        intentId: dto.intent_id,
      });
      return toWaiverResponse(row);
    });
  }

  decide(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceWaiverDecisionDto,
  ) {
    const digest = semanticDigest('finance.waiver.decide', {
      waiver_id: id,
      decision: dto.decision,
      note: dto.note,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, tenantId);
      const waiver = await tx.finance_waivers.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          organization_id: { in: scope.organizationIds },
        },
      });
      if (!waiver) throw new NotFoundException('Waiver not found');
      if (waiver.decision_intent_id === dto.intent_id) {
        assertSameIntent(waiver.decision_digest ?? '', digest);
        return toWaiverResponse(waiver);
      }
      if (waiver.status !== 'requested') {
        throw new ConflictException('This waiver has already been decided');
      }
      assertDistinctActor(waiver.requested_by, actorId);
      if (dto.decision === 'apply') {
        const obligation = await loadWaiverObligation(tx, {
          tenantId,
          invoiceId: waiver.invoice_id,
          scope,
          includeRequested: false,
          excludeWaiverId: waiver.id,
        });
        assertSameCurrency(obligation.currency, waiver.currency);
        assertWithinHeadroom(obligation.headroom, waiver.amount);
      }
      const status = dto.decision === 'apply' ? 'applied' : 'rejected';
      const claimed = await tx.finance_waivers.updateMany({
        where: {
          id: waiver.id,
          tenant_id: tenantId,
          organization_id: waiver.organization_id,
          status: 'requested',
          version: waiver.version,
        },
        data: {
          status,
          decided_by: actorId,
          decided_at: new Date(),
          decision_intent_id: dto.intent_id,
          decision_digest: digest,
          decision_note: dto.note ?? null,
          version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('This waiver changed; reload and retry');
      }
      await writeAdjustmentAudit(tx, {
        tenantId,
        actorId,
        resourceType: 'FinanceWaiver',
        resourceId: waiver.id,
        action: `finance.waiver.${status}`,
        organizationId: waiver.organization_id,
        operation: 'finance.waiver.decide',
        intentId: dto.intent_id,
      });
      return toWaiverResponse({
        ...waiver,
        status,
        version: waiver.version + 1,
      });
    });
  }

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceWaiverListQueryDto,
  ) {
    return listWaivers(this.prisma, tenantId, scope, query);
  }
}
