import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { setInvoiceStatusFromCurrentPaid } from '../finance/credit-invoice';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';
import { classifyMpesaResultCode } from './mpesa-result-code';
import {
  paymentBelongsToParentChildren,
  shapeMpesaStatus,
} from './financial-child-scope.helper';

// M-Pesa STK status read/reconcile path (Q-10): queries Daraja for a pending
// push's result and reconciles the linked invoice. Daraja auth fns duplicated.
@Injectable()
export class FinancialMpesaStatusService {
  private readonly logger = new Logger(FinancialMpesaStatusService.name);

  private readonly mpesaConsumerKey: string | undefined;
  private readonly mpesaConsumerSecret: string | undefined;
  private readonly mpesaPasskey: string | undefined;
  private readonly mpesaShortcode: string;
  private readonly mpesaBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.mpesaConsumerKey = this.config.get<string>('MPESA_CONSUMER_KEY');
    this.mpesaConsumerSecret = this.config.get<string>('MPESA_CONSUMER_SECRET');
    this.mpesaPasskey = this.config.get<string>('MPESA_PASSKEY');
    this.mpesaShortcode =
      this.config.get<string>('MPESA_SHORTCODE') || '174379';
    this.mpesaBaseUrl =
      this.config.get<string>('MPESA_ENVIRONMENT') === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';
  }

  private get mpesaCredentialsPresent(): boolean {
    return !!(
      this.mpesaConsumerKey &&
      this.mpesaConsumerSecret &&
      this.mpesaPasskey
    );
  }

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

  async checkMpesaStatus(
    tenantId: string,
    checkoutRequestId: string,
    parentScopeUserId?: string,
  ) {
    const payment = await this.prisma.payments.findFirst({
      where: {
        tenant_id: tenantId,
        OR: [
          { payment_reference: checkoutRequestId },
          { receipt_number: checkoutRequestId },
        ],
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
        student_id: true,
      },
    });

    if (!payment) return { status: 'NOT_FOUND', checkoutRequestId };

    // R55-02: clamp parent/student to OWN children BEFORE Daraja (guessable
    // receipt_number OR-arm → cross-family IDOR). NOT_FOUND = no oracle.
    if (
      parentScopeUserId &&
      !(await paymentBelongsToParentChildren(
        this.prisma,
        tenantId,
        parentScopeUserId,
        payment.student_id,
      ))
    ) {
      return { status: 'NOT_FOUND', checkoutRequestId };
    }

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
          const newStatus = classifyMpesaResultCode(queryData.ResultCode);

          if (newStatus !== payment.status) {
            // Atomic CAS: only the flip credits the invoice (no double-credit).
            await this.prisma.$transaction(async (tx) => {
              const flip = await tx.payments.updateMany({
                where: { id: payment.id, status: 'pending' },
                data: {
                  status: newStatus,
                  notes: `Daraja result: ${queryData.ResultDesc}`,
                  updated_at: new Date(),
                },
              });
              if (flip.count === 0) return;
              if (newStatus === 'completed' && payment.invoice_id) {
                const invoice = await tx.invoices.findFirst({
                  where: { id: payment.invoice_id, tenant_id: tenantId },
                  select: { id: true, status: true },
                });
                // Do NOT credit a written-off invoice. If it was cancelled/void/
                // refunded after the STK push was raised, a late Daraja success
                // must leave the payment 'completed' (for manual reconciliation)
                // but must NOT resurrect the invoice back to paid/partial.
                const terminal =
                  !!invoice?.status &&
                  TERMINAL_CREDIT_STATUSES.includes(
                    String(invoice.status).toLowerCase(),
                  );
                if (invoice && !terminal) {
                  const amt = Math.round(Number(payment.amount) * 100) / 100;
                  // Increment FIRST, then derive status from fresh total (R27-01).
                  // Terminal filter in the WHERE keeps it race-safe.
                  await tx.invoices.updateMany({
                    where: {
                      id: invoice.id,
                      tenant_id: tenantId,
                      status: { notIn: TERMINAL_CREDIT_STATUSES },
                    },
                    data: {
                      amount_paid: { increment: amt },
                      updated_at: new Date(),
                    },
                  });
                  await setInvoiceStatusFromCurrentPaid(
                    tx,
                    tenantId,
                    invoice.id,
                  );
                }
              }
            });

            return shapeMpesaStatus(payment, newStatus, new Date(), {
              daraja_result: queryData.ResultDesc,
            });
          }
        }
      } catch (err) {
        this.logger.error(
          `Failed to query M-Pesa status for ${checkoutRequestId}: ${(err as Error).message}`,
        );
      }
    }

    return shapeMpesaStatus(payment, payment.status, payment.updated_at);
  }
}
