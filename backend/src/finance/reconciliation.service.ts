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

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    private prisma: PrismaService,
    private matching: ReconciliationMatchingService,
    private credit: ReconciliationCreditService,
    private engine: ReconciliationEngineService,
  ) {}

  async reconcilePayment(paymentId: string, tenantId: string) {
    return this.engine.reconcilePayment(paymentId, tenantId);
  }

  async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: number, // justified: API amount checked against the locked Decimal payment
    tenantId: string,
  ): Promise<void> {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    await this.prisma.$transaction(async (tx) => {
      // The scalar invoice_id claim consumes the entire payment row. Lock it so
      // a concurrent correction cannot change the amount after this equality
      // check and strand a residual with no allocation record.
      const rows = await tx.$queryRaw<
        Array<{ amount: Prisma.Decimal; currency: string | null }>
      >(
        Prisma.sql`SELECT amount, currency FROM payments WHERE id = ${paymentId}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`,
      );
      if (!rows[0]) {
        throw new NotFoundException(`Payment ${paymentId} not found`);
      }
      const requestedCents = Math.round(Number(amount) * 100);
      const paymentCents = Math.round(Number(rows[0].amount) * 100);
      if (
        !Number.isSafeInteger(requestedCents) ||
        requestedCents !== paymentCents
      ) {
        throw new BadRequestException(
          'Direct reconciliation must apply the full payment amount',
        );
      }
      // Discard the internal "applied" boolean — the public contract stays void.
      await this.matching.applyPaymentToInvoice(
        paymentId,
        invoiceId,
        amount,
        tenantId,
        tx,
        { amount: rows[0].amount, currency: rows[0].currency },
      );
    });
  }

  /**
   * Match a payment to an invoice using the payment's full amount. Tenant is
   * resolved from the caller (userId → profiles.tenant_id), not the request.
   */
  async matchPaymentToInvoice(
    userId: string,
    paymentId: string,
    invoiceId: string,
  ): Promise<void> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = u?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const payment = await this.prisma.payments.findFirst({
      where: { id: paymentId, tenant_id: tenantId },
      select: { amount: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return this.applyPaymentToInvoice(
      paymentId,
      invoiceId,
      Number(payment.amount),
      tenantId,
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
    amount: number, // justified: validated major-unit amount delegated to Decimal accounting
    tenantId: string,
  ) {
    return this.credit.applyCreditNote(
      creditNoteId,
      invoiceId,
      amount,
      tenantId,
    );
  }

  async getHistory(tenantId: string, limit: number) {
    return this.matching.getHistory(tenantId, limit);
  }

  async autoMatchAll(tenantId: string) {
    if (!tenantId) return { matched: 0, unmatched: 0, errors: [] };

    const where: Prisma.paymentsWhereInput = {
      tenant_id: tenantId,
      status: 'completed',
      invoice_id: null,
      deleted_at: null,
      NOT: { metadata: { path: ['needs_review'], equals: true } },
    };

    // True denominator over the FULL completed, unlinked set — never a capped
    // page. reconcilePayment claims the invoice, so the count is the stable
    // pre-run population denominator (R33).
    const trueTotal = await this.prisma.payments.count({ where });

    let matchedCount = 0;
    const errors: string[] = [];

    // Cursor-page the ENTIRE set so matching actually runs on every payment,
    // not just the first 500. Ordering by id and advancing past the last id
    // means already-processed rows (whose status is unchanged) are never
    // revisited or double-reconciled.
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
          const result = await this.engine.reconcilePayment(p.id, tenantId);
          if (['matched', 'partial', 'overpayment'].includes(result.status)) {
            matchedCount++;
          }
        } catch (e: unknown) {
          // Log the raw fault server-side, but NEVER echo a raw Prisma message
          // (constraint/column/SQL detail) to the client — return a friendly
          // mapped message for known client faults, else a generic line.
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
