import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ModuleRef } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { mapPrismaError } from '../common/filters/prisma-error.mapper';
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { ReconciliationEngineService } from './reconciliation-engine.service';
import { appendReconciliationError } from './reconciliation-error-collector.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationSql } from './finance-organization-scope.helper';
import { loadUserScopedReconciliationPayment } from './reconciliation-user-payment.helper';
import { loadAutoMatchPaymentIds } from './reconciliation-auto-match-cohort.helper';
import { assertAutomaticAllocationPolicy } from '../finance-collection/ledger/ledger.constants';
import {
  delegateLegacyAllocation,
  type LegacyAllocationRequest,
} from './legacy-reconciliation-allocation.helper';
import { financeForbidden } from './finance-refusal';

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    private prisma: PrismaService,
    private matching: ReconciliationMatchingService,
    private credit: ReconciliationCreditService,
    private engine: ReconciliationEngineService,
    private moduleRef: ModuleRef,
  ) {}

  async reconcilePayment(
    paymentId: string,
    tenantId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.engine.reconcilePayment(paymentId, tenantId, actorScope);
  }

  async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: Prisma.Decimal.Value,
    tenantId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<void> {
    if (!tenantId) throw financeForbidden('Tenant context required');
    await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ amount: Prisma.Decimal; currency: string | null }>
      >(
        Prisma.sql`SELECT p.amount, p.currency FROM payments p
          WHERE p.id = ${paymentId}::uuid
            AND p.tenant_id = ${tenantId}::uuid
            AND p.deleted_at IS NULL
            ${paymentOrganizationSql(actorScope, tenantId)}
          FOR UPDATE`,
      );
      if (!rows[0]) {
        throw new NotFoundException(`Payment ${paymentId} not found`);
      }
      const requested = new Prisma.Decimal(amount);
      if (!requested.equals(rows[0].amount)) {
        throw new BadRequestException(
          'Direct reconciliation must apply the full payment amount',
        );
      }
      await this.matching.applyPaymentToInvoice(
        paymentId,
        invoiceId,
        amount,
        tenantId,
        tx,
        { amount: rows[0].amount, currency: rows[0].currency },
        actorScope,
      );
    });
  }

  async matchPaymentToInvoice(
    userId: string,
    paymentId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<void> {
    const { tenantId, amount } = await loadUserScopedReconciliationPayment(
      this.prisma,
      userId,
      paymentId,
      actorScope,
    );
    return this.applyPaymentToInvoice(
      paymentId,
      invoiceId,
      amount,
      tenantId,
      actorScope,
    );
  }

  /**
   * FR-028: the explicit reconcile/match routes delegate to the ledger
   * allocation contract instead of writing invoice money. Without a linked
   * settlement the helper answers the registered disabled response.
   */
  delegateLegacyAllocation(request: LegacyAllocationRequest) {
    return delegateLegacyAllocation(this.prisma, this.moduleRef, request);
  }

  async createCreditNote(
    data: Parameters<ReconciliationCreditService['createCreditNote']>[0],
  ) {
    return this.credit.createCreditNote(data);
  }

  async getCreditNotes(studentId: string, tenantId: string) {
    return this.credit.getCreditNotes(studentId, tenantId);
  }

  /** FR-018: the actor and scope reach the redemption; it refuses without an actor. */
  async applyCreditNote(
    creditNoteId: string,
    invoiceId: string,
    amount: Prisma.Decimal.Value,
    tenantId: string,
    options?: Parameters<ReconciliationCreditService['applyCreditNote']>[4],
  ) {
    return this.credit.applyCreditNote(
      creditNoteId,
      invoiceId,
      amount,
      tenantId,
      options,
    );
  }

  async getHistory(
    tenantId: string,
    limit: number,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.matching.getHistory(tenantId, limit, actorScope);
  }

  async autoMatchAll(tenantId: string, actorScope?: ActorOrganizationScope) {
    assertAutomaticAllocationPolicy(); // FR-022: no approved allocation policy, deny by default
    if (!tenantId) return { matched: 0, unmatched: 0, errors: [] };

    const payments = await loadAutoMatchPaymentIds(
      this.prisma,
      tenantId,
      actorScope,
    );

    let matchedCount = 0;
    const errors: string[] = [];

    for (const payment of payments) {
      try {
        const result = await this.engine.reconcilePayment(
          payment.id,
          tenantId,
          actorScope,
        );
        if (['matched', 'partial', 'overpayment'].includes(result.status)) {
          matchedCount++;
        }
      } catch (e: unknown) {
        this.logger.error(
          `Auto-match failed for payment ${payment.id}: ${
            e instanceof Error ? e.message : String(e)
          }`,
          e instanceof Error ? e.stack : undefined,
        );
        const mapped = mapPrismaError(e);
        appendReconciliationError(
          errors,
          `Payment ${payment.id}: ${mapped ? mapped.message : 'could not be reconciled'}`,
        );
      }
    }

    return {
      matched: matchedCount,
      unmatched: payments.length - matchedCount,
      errors,
    };
  }
}
