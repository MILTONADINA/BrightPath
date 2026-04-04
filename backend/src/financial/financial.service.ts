import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FinancialService {
  private readonly logger = new Logger(FinancialService.name);

  private readonly mpesaConsumerKey: string | undefined;
  private readonly mpesaConsumerSecret: string | undefined;
  private readonly mpesaPasskey: string | undefined;
  private readonly mpesaShortcode: string;
  private readonly mpesaCallbackUrl: string | undefined;
  private readonly mpesaBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.mpesaConsumerKey = this.config.get<string>('MPESA_CONSUMER_KEY');
    this.mpesaConsumerSecret = this.config.get<string>('MPESA_CONSUMER_SECRET');
    this.mpesaPasskey = this.config.get<string>('MPESA_PASSKEY');
    this.mpesaShortcode = this.config.get<string>('MPESA_SHORTCODE') || '174379';
    this.mpesaCallbackUrl = this.config.get<string>('MPESA_CALLBACK_URL');
    const env = this.config.get<string>('MPESA_ENVIRONMENT') || 'sandbox';
    this.mpesaBaseUrl =
      env === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';
  }

  private get mpesaCredentialsPresent(): boolean {
    return !!(this.mpesaConsumerKey && this.mpesaConsumerSecret && this.mpesaPasskey);
  }

  /**
   * Obtain an OAuth access token from the Daraja API.
   */
  private async getMpesaAccessToken(): Promise<string> {
    const credentials = Buffer.from(
      `${this.mpesaConsumerKey}:${this.mpesaConsumerSecret}`,
    ).toString('base64');

    const res = await fetch(
      `${this.mpesaBaseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: 'GET',
        headers: { Authorization: `Basic ${credentials}` },
      },
    );

    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `M-Pesa OAuth token request failed (${res.status}): ${body}`,
      );
    }

    const json = (await res.json()) as { access_token: string };
    return json.access_token;
  }

  /**
   * Generate the timestamp and password required by the STK Push API.
   */
  private generateMpesaPassword(): { timestamp: string; password: string } {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const timestamp =
      `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
      `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const password = Buffer.from(
      `${this.mpesaShortcode}${this.mpesaPasskey}${timestamp}`,
    ).toString('base64');
    return { timestamp, password };
  }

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
        invoiceItems: {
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
      include: { invoiceItems: true },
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
        invoiceItems: true,
      },
    });
  }

  async findOneInvoice(tenantId: string, id: string) {
    return this.prisma.invoices.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: { include: { profiles: true } },
        invoiceItems: true,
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
  // M-PESA (Daraja API)
  // ============================================================================

  /**
   * Initiate an M-Pesa STK Push payment.
   *
   * When MPESA_CONSUMER_KEY is not configured, falls back to simulation mode
   * that creates a pending payment record without calling the Daraja API.
   */
  async initiateMpesaPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    const phoneNumber = data.phone_number as string;
    const amount = data.amount as number;
    const accountReference = (data.account_reference as string) || 'BrightPath';
    const transactionDesc =
      (data.transaction_desc as string) || 'Fee Payment';
    const invoiceId = data.invoice_id as string | undefined;
    const studentId = data.student_id as string | undefined;

    // ------------------------------------------------------------------
    // Simulation mode — no Daraja credentials configured
    // ------------------------------------------------------------------
    if (!this.mpesaCredentialsPresent) {
      this.logger.warn(
        'M-Pesa credentials not configured — running in simulation mode',
      );

      const simCheckoutId = `sim_${randomUUID().replace(/-/g, '')}`;

      await this.prisma.payments.create({
        data: {
          tenant_id: tenantId,
          student_id: studentId as string,
          amount,
          payment_method: 'mpesa',
          payment_date: new Date(),
          receipt_number: `SIM-${randomUUID().split('-')[0].toUpperCase()}`,
          status: 'pending',
          payment_reference: simCheckoutId,
          invoice_id: invoiceId as string | undefined,
          processed_by: userId,
          notes: 'Simulation — M-Pesa credentials not configured' as string | undefined,
        },
      });

      return {
        success: true,
        simulation: true,
        checkout_request_id: simCheckoutId,
        message:
          'M-Pesa payment simulated. Configure MPESA_CONSUMER_KEY for live transactions.',
      };
    }

    // ------------------------------------------------------------------
    // Live Daraja STK Push
    // ------------------------------------------------------------------
    const accessToken = await this.getMpesaAccessToken();
    const { timestamp, password } = this.generateMpesaPassword();

    const stkPayload = {
      BusinessShortCode: this.mpesaShortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.round(amount), // Daraja expects integer amounts
      PartyA: phoneNumber,
      PartyB: this.mpesaShortcode,
      PhoneNumber: phoneNumber,
      CallBackURL: this.mpesaCallbackUrl || `${this.mpesaBaseUrl}/callback`,
      AccountReference: accountReference,
      TransactionDesc: transactionDesc,
    };

    const res = await fetch(
      `${this.mpesaBaseUrl}/mpesa/stkpush/v1/processrequest`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(stkPayload),
      },
    );

    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `M-Pesa STK Push request failed (${res.status}): ${body}`,
      );
    }

    const stkResponse = (await res.json()) as {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResponseCode: string;
      ResponseDescription: string;
      CustomerMessage: string;
    };

    if (stkResponse.ResponseCode !== '0') {
      throw new Error(
        `M-Pesa STK Push rejected: ${stkResponse.ResponseDescription}`,
      );
    }

    // Persist a pending payment record keyed by CheckoutRequestID
    await this.prisma.payments.create({
      data: {
        tenant_id: tenantId,
        student_id: studentId as string,
        amount,
        payment_method: 'mpesa',
        payment_date: new Date(),
        receipt_number: `MPE-${randomUUID().split('-')[0].toUpperCase()}`,
        status: 'pending',
        payment_reference: stkResponse.CheckoutRequestID,
        invoice_id: invoiceId as string | undefined,
        processed_by: userId,
        notes: `MerchantRequestID: ${stkResponse.MerchantRequestID}` as string | undefined,
      },
    });

    return {
      success: true,
      simulation: false,
      checkout_request_id: stkResponse.CheckoutRequestID,
      merchant_request_id: stkResponse.MerchantRequestID,
      message: stkResponse.CustomerMessage,
    };
  }

  /**
   * Check the status of an M-Pesa STK Push transaction.
   *
   * When Daraja credentials are available, queries the STK Push Query API
   * and updates the local payment record. Otherwise falls back to a local
   * DB lookup only.
   */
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
        invoice_id: true,
      },
    });

    if (!payment) {
      return { status: 'NOT_FOUND', checkoutRequestId };
    }

    // If credentials present and payment still pending, query Daraja
    if (this.mpesaCredentialsPresent && payment.status === 'pending') {
      try {
        const accessToken = await this.getMpesaAccessToken();
        const { timestamp, password } = this.generateMpesaPassword();

        const queryRes = await fetch(
          `${this.mpesaBaseUrl}/mpesa/stkpushquery/v1/query`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              BusinessShortCode: this.mpesaShortcode,
              Password: password,
              Timestamp: timestamp,
              CheckoutRequestID: checkoutRequestId,
            }),
          },
        );

        if (queryRes.ok) {
          const queryData = (await queryRes.json()) as {
            ResultCode: string;
            ResultDesc: string;
          };

          const newStatus: string =
            queryData.ResultCode === '0' ? 'completed' : 'failed';

          if (newStatus !== payment.status) {
            await this.prisma.payments.update({
              where: { id: payment.id },
              data: {
                status: newStatus,
                notes: `Daraja result: ${queryData.ResultDesc}`,
                updated_at: new Date(),
              },
            });

            // If completed and linked to an invoice, update invoice balance
            if (newStatus === 'completed' && payment.invoice_id) {
              const invoice = await this.prisma.invoices.findFirst({
                where: { id: payment.invoice_id, tenant_id: tenantId },
              });
              if (invoice) {
                const newPaid =
                  (Number(invoice.amount_paid) || 0) +
                  Number(payment.amount);
                const invoiceStatus =
                  newPaid >= (Number(invoice.total_amount) || 0)
                    ? 'paid'
                    : 'partial';
                await this.prisma.invoices.update({
                  where: { id: invoice.id },
                  data: {
                    amount_paid: newPaid,
                    status: invoiceStatus,
                    updated_at: new Date(),
                  },
                });
              }
            }

            return {
              id: payment.id,
              status: newStatus,
              checkoutRequestId: payment.payment_reference,
              amount: payment.amount,
              currency: payment.currency,
              receipt_number: payment.receipt_number,
              updated_at: new Date(),
              daraja_result: queryData.ResultDesc,
            };
          }
        }
      } catch (err) {
        this.logger.error(
          `Failed to query M-Pesa status for ${checkoutRequestId}: ${(err as Error).message}`,
        );
        // Fall through to return local state
      }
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
