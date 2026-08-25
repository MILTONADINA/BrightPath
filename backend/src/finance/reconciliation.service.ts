import {
  Injectable,
  Logger,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { mapPrismaError } from '../common/filters/prisma-error.mapper';
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { ReconciliationEngineService } from './reconciliation-engine.service';
import { appendReconciliationError } from './reconciliation-error-collector.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  paymentOrganizationSql,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import { loadUserScopedReconciliationPayment } from './reconciliation-user-payment.helper';

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    private prisma: PrismaService,
    private matching: ReconciliationMatchingService,
    private credit: ReconciliationCreditService,
    private engine: ReconciliationEngineService,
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
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ amount: Prisma.Decimal; currency: string | null }>
      >(
        Prisma.sql`SELECT p.amount, p.currency FROM payments p
          WHERE p.id = ${paymentId}::uuid
            AND p.tenant_id = ${tenantId}::uuid
            ${paymentOrganizationSql(actorScope)}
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

  async createCreditNote(
    data: Parameters<ReconciliationCreditService['createCreditNote']>[0],
  ) {
    return this.credit.createCreditNote(data);
  }

  async getCreditNotes(studentId: string, tenantId: string) {
    return this.credit.getCreditNotes(studentId, tenantId);
  }

  async applyCreditNote(
    creditNoteId: string,
    invoiceId: string,
    amount: Prisma.Decimal.Value,
    tenantId: string,
  ) {
    return this.credit.applyCreditNote(
      creditNoteId,
      invoiceId,
      amount,
      tenantId,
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
    if (!tenantId) return { matched: 0, unmatched: 0, errors: [] };

    const where: Prisma.paymentsWhereInput = {
      tenant_id: tenantId,
      status: 'completed',
      invoice_id: null,
      deleted_at: null,
      NOT: { metadata: { path: ['needs_review'], equals: true } },
      ...paymentOrganizationWhere(actorScope),
    };

    const trueTotal = await this.prisma.payments.count({ where });

    let matchedCount = 0;
    const errors: string[] = [];

    let cursor: string | undefined;
    for (;;) {
      const page = await this.prisma.payments.findMany({
        where,
        select: { id: true },
        orderBy: { id: 'asc' },
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (page.length === 0) break;

      for (const p of page) {
        try {
          const result = await this.engine.reconcilePayment(
            p.id,
            tenantId,
            actorScope,
          );
          if (['matched', 'partial', 'overpayment'].includes(result.status)) {
            matchedCount++;
          }
        } catch (e: unknown) {
          this.logger.error(
            `Auto-match failed for payment ${p.id}: ${
              e instanceof Error ? e.message : String(e)
            }`,
            e instanceof Error ? e.stack : undefined,
          );
          const mapped = mapPrismaError(e);
          appendReconciliationError(
            errors,
            `Payment ${p.id}: ${mapped ? mapped.message : 'could not be reconciled'}`,
          );
        }
      }

      cursor = page[page.length - 1].id;
      if (page.length < 500) break;
    }

    return {
      matched: matchedCount,
      unmatched: trueTotal - matchedCount,
      errors,
    };
  }
}
