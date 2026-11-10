import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { DEFAULT_CURRENCY } from './currency-default';
import { ManualInvoiceSettlementDto } from './dto/fee-policy-invoice.dto';
import { outstandingOf } from './invoice-correction.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  applyManualSettlement,
  assertSettlementPayerAndCurrency,
  invoiceOrganizationWhere,
  invoiceSummary,
  manualSettlementReference,
  parseSettlementAmount,
  recordSettlementAudit,
  writeSettlementBalance,
} from './invoice-manual-settlement.helper';
import {
  assertNotFutureCapture,
  assertReferenceUnused,
  assertReplayMatches,
  evidenceColumns,
  parseSettlementEvidence,
} from './invoice-manual-settlement-evidence.helper';
import type { SettlementEvidence } from './invoice-manual-settlement-evidence.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * BP-INVOICE-SETTLE-001 / INV-MONEY-020: a manual (cash or bank) settlement of
 * an open invoice. Exact Decimal arithmetic, one payment per client key, the
 * payment, balance and audit row committed in one serializable transaction,
 * and reads and writes limited to the caller's schools. The receipt or bank
 * reference, captured date and evidence are required (BP-FIN-MANUAL-SETTLEMENT-001).
 */
@Injectable()
export class InvoiceManualSettlementService {
  constructor(private readonly prisma: PrismaService) {}

  async settle(
    userId: string,
    invoiceId: string,
    dto: ManualInvoiceSettlementDto,
    idempotencyKey: string,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const amount = parseSettlementAmount(dto.amount);
    const evidence = parseSettlementEvidence(dto);
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.settleInTransaction(tx, {
            userId,
            invoiceId,
            amount,
            method: dto.payment_method,
            studentId: dto.student_id,
            currency: dto.currency,
            reference: manualSettlementReference(idempotencyKey),
            evidence,
            scope,
            tenantId,
          }),
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 10_000,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new ConflictException(
          'This settlement is already being recorded; retry with the same idempotency key',
        );
      }
      throw error;
    }
  }

  private async settleInTransaction(
    tx: Prisma.TransactionClient,
    args: {
      userId: string;
      invoiceId: string;
      amount: Prisma.Decimal;
      method: string;
      studentId: string;
      currency: string;
      reference: string;
      evidence: SettlementEvidence;
      scope: ActorOrganizationScope | undefined;
      tenantId: string;
    },
  ) {
    const { userId, invoiceId, amount, method, reference, evidence } = args;
    const { scope, tenantId } = args;
    const invoice = await tx.invoices.findFirst({
      where: {
        id: invoiceId,
        tenant_id: tenantId,
        deleted_at: null,
        ...invoiceOrganizationWhere(scope),
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    assertSettlementPayerAndCurrency(invoice, args.studentId, args.currency);

    // Replay: the same client key returns the first settlement, never a second payment.
    const replayed = await tx.payments.findFirst({
      where: { tenant_id: tenantId, payment_reference: reference },
    });
    if (replayed) {
      assertReplayMatches(replayed, {
        invoiceId: invoice.id,
        amount,
        method,
        evidence,
      });
      return {
        payment: replayed,
        created: false,
        invoice: invoiceSummary(invoice),
      };
    }

    if (
      !OUTSTANDING_INVOICE_STATUSES.some((status) => status === invoice.status)
    ) {
      throw new ConflictException('Invoice is not open for settlement');
    }
    await assertReferenceUnused(tx, {
      tenantId,
      organizationId: invoice.organization_id,
      method,
      reference: evidence.reference,
    });
    const total = new Prisma.Decimal(invoice.total_amount);
    const paid = new Prisma.Decimal(invoice.amount_paid ?? 0);
    const next = applyManualSettlement(outstandingOf(invoice), paid, amount);

    assertNotFutureCapture(
      evidence,
      await resolveTenantLocalDate(tx, tenantId),
    );
    const payment = await tx.payments.create({
      data: {
        id: randomUUID(),
        tenant_id: tenantId,
        receipt_number: `MS-${randomUUID()}`,
        student_id: invoice.student_id,
        invoice_id: invoice.id,
        amount,
        payment_method: method,
        payment_reference: reference,
        ...evidenceColumns(evidence),
        processed_by: userId,
        status: 'completed',
        currency: invoice.currency ?? DEFAULT_CURRENCY,
        organization_id: invoice.organization_id,
      },
    });

    await writeSettlementBalance(tx, { tenantId, invoice, paid, next });
    await recordSettlementAudit(tx, {
      tenantId,
      userId,
      invoice,
      paymentId: payment.id,
      amount,
      method,
      balanceAfter: next.balance,
    });
    return {
      payment,
      created: true,
      invoice: {
        id: invoice.id,
        total_amount: total.toFixed(2),
        amount_paid: next.amount_paid.toFixed(2),
        balance: next.balance.toFixed(2),
        status: next.status,
      },
    };
  }
}
