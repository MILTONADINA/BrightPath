import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePendingPaymentDto } from './dto/create-pending-payment.dto';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * Reconciliation / receipt / pending-payment reads + the pending-payment
 * create, split out so payments-query.service stays within its line budget.
 * Tenant is resolved from the caller, never trusted from the request.
 */
@Injectable()
export class FinancePaymentsExtraService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Find an existing payment with the same external reference (dup guard). */
  async findDuplicate(
    userId: string,
    transactionId: string,
    paymentMethod?: string,
  ) {
    const t = await this.tenant(userId);
    if (!t || !transactionId) return null;
    return this.prisma.payments.findFirst({
      where: {
        tenant_id: t,
        payment_reference: transactionId,
        ...(paymentMethod ? { payment_method: paymentMethod } : {}),
      },
      include: { invoices: { select: { id: true, invoice_number: true } } },
    });
  }

  /** Completed payments (receipts) recorded against an invoice. */
  async findReceiptsByInvoice(userId: string, invoiceId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    return this.prisma.payments.findMany({
      where: {
        tenant_id: t,
        invoice_id: invoiceId,
        status: 'completed',
        deleted_at: null,
      },
      take: 100,
      orderBy: { payment_date: 'desc' },
    });
  }

  /** Invoices that have at least one not-yet-completed payment. */
  async findUnreconciledInvoices(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    return this.prisma.invoices.findMany({
      where: {
        tenant_id: t,
        deleted_at: null,
        payments: { some: { status: { not: 'completed' } } },
      },
      take: 100,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: { due_date: 'asc' },
    });
  }

  /** Create (idempotently) a pending payment for an online payment intent. */
  async createPending(userId: string, dto: CreatePendingPaymentDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');

    const existing = await this.prisma.payments.findFirst({
      where: { tenant_id: t, payment_reference: dto.paymentIntentId },
      select: { id: true },
    });
    if (existing) return { paymentId: existing.id };

    const invoice = await this.prisma.invoices.findFirst({
      where: { id: dto.invoiceId, tenant_id: t, deleted_at: null },
      select: { student_id: true, currency: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const payment = await this.prisma.payments.create({
      data: {
        tenant_id: t,
        invoice_id: dto.invoiceId,
        student_id: invoice.student_id,
        amount: dto.amount,
        // Third route with this omission (after both bank-transfer paths).
        // payments.currency is @default("KES"), so a USD or NGN invoice was
        // settled by a payment row claiming KES and reconciliation summed two
        // currencies as one. Carried from the invoice, never defaulted.
        currency: (invoice.currency ?? 'KES').toUpperCase(),
        payment_method: 'online',
        payment_reference: dto.paymentIntentId,
        receipt_number: dto.paymentIntentId,
        payment_date: await resolveTenantLocalDate(this.prisma, t),
        status: 'pending',
      },
      select: { id: true },
    });
    return { paymentId: payment.id };
  }
}
