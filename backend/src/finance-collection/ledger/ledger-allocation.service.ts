import { Injectable, NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameCurrency,
  assertSameIntent,
  assertWithinHeadroom,
} from '../finance-collection-intent.helper';
import type {
  FinanceLedgerAllocateDto,
  FinanceLedgerAllocateResponseDto,
  FinanceLedgerAllocationListQueryDto,
} from './dto/ledger-allocation.dto';
import {
  allocationDigest,
  listSettlementAllocations,
  parseAllocationLines,
  sumLines,
  toAllocationResponse,
  toSettlementSummary,
} from './ledger-allocation.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import {
  assertConclusiveSettlement,
  assertSameLearner,
  assertSamePayer,
  loadLedgerObligation,
  loadLedgerSettlement,
  rethrowLedgerConstraint,
} from './ledger-headroom.helper';

/**
 * FR-022 / US-19.4: allocate one conclusively captured or manual settlement
 * across explicitly named obligations. Currency, learner and payer must
 * match; the total never exceeds the settlement's unallocated value or any
 * obligation's shared headroom. Every check and write runs under the tenant
 * finance writer lock (compare-and-set), backed by a deferred headroom
 * trigger. A replay of the same intent returns the prior allocation; nothing
 * allocates automatically because no allocation policy is approved.
 */
@Injectable()
export class FinanceLedgerAllocationService {
  constructor(private readonly prisma: PrismaService) {}

  async allocate(
    settlementId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceLedgerAllocateDto,
    retried = false,
  ): Promise<FinanceLedgerAllocateResponseDto> {
    const lines = parseAllocationLines(dto);
    const digest = allocationDigest(settlementId, dto, lines);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, tenantId);
        const prior = await tx.ledger_allocations.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: { in: scope.organizationIds },
            intent_id: dto.intent_id,
            kind: 'allocate',
          },
          orderBy: { obligation_id: 'asc' },
          take: 21,
        });
        if (prior.length > 0) {
          // The digest binds the settlement id, so another settlement or
          // other lines under one intent id is a conflict, never an effect.
          for (const row of prior) {
            assertSameIntent(row.semantic_digest, digest);
          }
          const settlement = await loadLedgerSettlement(tx, {
            tenantId,
            settlementId,
            scope,
          });
          return {
            allocations: prior.map(toAllocationResponse),
            settlement: toSettlementSummary(settlement),
            replayed: true,
          };
        }
        const settlement = await loadLedgerSettlement(tx, {
          tenantId,
          settlementId,
          scope,
        });
        assertConclusiveSettlement(settlement);
        assertSameCurrency(settlement.currency, dto.currency);
        assertWithinHeadroom(settlement.unallocated, sumLines(lines));
        const created = [];
        for (const line of lines) {
          const obligation = await loadLedgerObligation(tx, {
            tenantId,
            obligationId: line.obligationId,
            scope,
          });
          if (obligation.organizationId !== settlement.organizationId) {
            throw new NotFoundException('Obligation not found');
          }
          assertSameLearner(settlement.studentId, obligation.studentId);
          assertSamePayer(settlement.payerRef, obligation.payerRef);
          assertSameCurrency(obligation.currency, dto.currency);
          assertWithinHeadroom(obligation.headroom, line.amount);
          const row = await tx.ledger_allocations.create({
            data: {
              tenant_id: tenantId,
              organization_id: settlement.organizationId,
              settlement_id: settlement.id,
              obligation_id: obligation.id,
              student_id: obligation.studentId,
              kind: 'allocate',
              amount: line.amount,
              currency: dto.currency,
              intent_id: dto.intent_id,
              semantic_digest: digest,
              allocated_by: actorId,
              policy_ref: null,
            },
          });
          await writeLedgerAudit(tx, {
            tenantId,
            actorId,
            resourceType: 'LedgerAllocation',
            resourceId: row.id,
            action: 'finance.settlement.allocated',
          });
          created.push(row);
        }
        const after = await loadLedgerSettlement(tx, {
          tenantId,
          settlementId,
          scope,
        });
        return {
          allocations: created.map(toAllocationResponse),
          settlement: toSettlementSummary(after),
          replayed: false,
        };
      });
    } catch (error) {
      // A concurrent same-intent winner committed first: replay it once.
      if (!retried && (error as { code?: string })?.code === 'P2002') {
        return this.allocate(settlementId, tenantId, scope, actorId, dto, true);
      }
      return rethrowLedgerConstraint(error);
    }
  }

  list(
    settlementId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceLedgerAllocationListQueryDto,
  ) {
    return listSettlementAllocations(
      this.prisma,
      tenantId,
      scope,
      settlementId,
      query,
    );
  }
}
