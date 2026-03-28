import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FinancialService {
  private readonly logger = new Logger(FinancialService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  async createFeeStructure(tenantId: string, data: Record<string, unknown>) {
    return this.prisma.fee_structures.create({
      data: {
        tenant_id: tenantId,
        academic_year_id: data.academic_year_id as string,
        name: data.name as string,
        category: data.category as string,
        amount: data.amount as number,
        billing_frequency: (data.billing_frequency as string) || '',
        grade_level_id: (data.grade_level_id as string) || undefined,
        is_mandatory: (data.is_mandatory as boolean) ?? true,
        is_active: (data.is_active as boolean) ?? true,
      },
    });
  }

  async findAllFeeStructures(tenantId: string) {
    return this.prisma.fee_structures.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
      },
      take: 100,
      orderBy: { created_at: 'desc' },
      include: {
        grade_levels: true,
        academic_years: true,
      },
    });
  }

  async updateFeeStructure(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.fee_structures.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });
  }

  async deleteFeeStructure(tenantId: string, id: string) {
    // Soft delete
    return this.prisma.fee_structures.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        is_active: false,
        updated_at: new Date(),
      },
    });
  }

  // ============================================================================
  // INVOICES
  // ============================================================================

  async createInvoice(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    // data.items is array of { description, quantity, unit_price, ... }
    const items = (data.items as Array<Record<string, unknown>>) || [];
    const totalAmount = items.reduce(
      (sum: number, item: Record<string, unknown>) =>
        sum + (item.quantity as number) * (item.unit_price as number),
      0,
    );

    const invoice = await this.prisma.invoices.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id as string,
        academic_year_id: data.academic_year_id as string,
        term_id: data.term_id as string,
        issue_date: new Date(),
        due_date: new Date(data.due_date as string),
        invoice_number: `INV-${randomUUID().split('-')[0].toUpperCase()}`, // UUID-based to avoid collisions
        status: 'issued',
        created_by: userId,
        total_amount: totalAmount,
        balance: totalAmount,
        invoice_items: {
          create: items.map((item: Record<string, unknown>) => ({
            tenant_id: tenantId,
            description: item.description as string,
            quantity: item.quantity as number,
            unit_price: item.unit_price as number,
            amount: (item.quantity as number) * (item.unit_price as number),
            fee_structure_id: item.fee_structure_id as string | undefined,
          })),
        },
      },
      include: { invoice_items: true },
    });
    return invoice;
  }

  async findAllInvoices(tenantId: string, query: Record<string, unknown>) {
    const where: Record<string, unknown> = { tenant_id: tenantId };
    if (query.studentId) where.student_id = query.studentId;
    if (query.status) where.status = query.status;

    return this.prisma.invoices.findMany({
      where: where as {
        tenant_id: string;
        student_id?: string;
        status?: string;
      },
      take: 100,
      orderBy: { created_at: 'desc' },
      include: {
        students: { include: { profiles: true } },
        invoice_items: true,
      },
    });
  }

  async findOneInvoice(tenantId: string, id: string) {
    return this.prisma.invoices.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: { include: { profiles: true } },
        invoice_items: true,
      },
    });
  }

  async updateInvoice(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.invoices.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });
  }

  // ============================================================================
  // PAYMENTS
  // ============================================================================

  async recordPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    // Wrap payment creation + invoice update in a transaction for atomicity
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payments.create({
        data: {
          tenant_id: tenantId,
          student_id: data.student_id as string,
          amount: data.amount as number,
          payment_method: data.payment_method as string,
          payment_date: new Date(data.payment_date as string),
          receipt_number: `RCP-${randomUUID().split('-')[0].toUpperCase()}`,
          status: 'completed', // Default for recorded payments
          payment_reference: data.payment_reference as string | undefined,
          notes: data.notes as string | undefined,
          invoice_id: data.invoice_id as string | undefined,
          processed_by: userId,
        },
      });

      // Update invoice balance after payment within the same transaction
      if (data.invoice_id) {
        const invoice = await tx.invoices.findFirst({
          where: { id: data.invoice_id as string, tenant_id: tenantId },
        });
        if (invoice) {
          const newPaidAmount = (Number(invoice.amount_paid) || 0) + (data.amount as number);
          const newStatus = newPaidAmount >= (Number(invoice.total_amount) || 0) ? 'paid' : 'partial';
          await tx.invoices.update({
            where: { id: invoice.id },
            data: { amount_paid: newPaidAmount, status: newStatus },
          });
        }
      }

      return payment;
    });
  }

  async findAllPayments(tenantId: string, query: Record<string, unknown>) {
    const where: Record<string, unknown> = { tenant_id: tenantId };
    if (query.studentId) where.student_id = query.studentId;

    return this.prisma.payments.findMany({
      where: where as { tenant_id: string; student_id?: string },
      take: 100,
      orderBy: { payment_date: 'desc' },
      include: {
        students: { include: { profiles: true } },
        invoices: true,
      },
    });
  }

  async getReceipt(tenantId: string, id: string) {
    return this.prisma.payments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: { include: { profiles: true } },
        invoices: true,
      },
    });
  }

  // ============================================================================
  // STATS
  // ============================================================================

  async getFeeStats(tenantId: string) {
    // Aggregation per tenant
    const totalInvoiced = await this.prisma.invoices.aggregate({
      where: { tenant_id: tenantId, status: { not: 'canceled' } },
      _sum: { total_amount: true },
    });

    const totalCollected = await this.prisma.payments.aggregate({
      where: { tenant_id: tenantId, status: 'completed' },
      _sum: { amount: true },
    });

    const invoiceCounts = await this.prisma.invoices.groupBy({
      by: ['status'],
      where: { tenant_id: tenantId },
      _count: { id: true },
    });

    const totalInvoices = invoiceCounts.reduce(
      (acc, curr) => acc + curr._count.id,
      0,
    );
    const paidCount =
      invoiceCounts.find((c) => c.status === 'paid')?._count.id || 0;
    const pendingCount =
      invoiceCounts.find((c) =>
        ['issued', 'partially_paid'].includes(c.status || ''),
      )?._count.id || 0;
    const overdueCount =
      invoiceCounts.find((c) => c.status === 'overdue')?._count.id || 0;

    // pending balance?
    const totalPending =
      (Number(totalInvoiced._sum.total_amount) || 0) -
      (Number(totalCollected._sum.amount) || 0);

    return {
      totalInvoiced: Number(totalInvoiced._sum.total_amount) || 0,
      totalCollected: Number(totalCollected._sum.amount) || 0,
      totalPending: totalPending > 0 ? totalPending : 0,
      totalInvoices,
      paidCount,
      pendingCount,
      overdueCount,
    };
  }

  // ============================================================================
  // M-PESA (Stubs)
  // ============================================================================

  initiateMpesaPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    // Stub: Log and return success
    // In real impl: Iterate with Daraja API
    this.logger.warn(
      `Initiating M-Pesa Payment: ${JSON.stringify({ tenantId, userId, data })}`,
    );
    return {
      CheckoutRequestID: `ws_CO_${Date.now()}`,
      ResponseCode: '0',
      ResponseDescription: 'Success. Request accepted for processing',
      CustomerMessage: 'Success. Request accepted for processing',
    };
  }

  async checkMpesaStatus(tenantId: string, checkoutRequestId: string) {
    // Look up payment by the CheckoutRequestID stored as payment_reference
    const payment = await this.prisma.payments.findFirst({
      where: {
        payment_reference: checkoutRequestId,
        tenant_id: tenantId,
      },
      select: {
        id: true,
        status: true,
        payment_reference: true,
        amount: true,
        currency: true,
        receipt_number: true,
        updated_at: true,
        metadata: true,
      },
    });

    if (!payment) {
      return { status: 'NOT_FOUND', checkoutRequestId };
    }

    return {
      id: payment.id,
      status: payment.status,
      checkoutRequestId: payment.payment_reference,
      amount: payment.amount,
      currency: payment.currency,
      receipt_number: payment.receipt_number,
      updated_at: payment.updated_at,
    };
  }
}
