import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceStatusForPaid } from '../finance/invoice-status';

// M-Pesa STK status read/reconcile path extracted from
// FinancialMpesaService for Q-10. checkMpesaStatus queries Daraja for
// the final result of a pending STK push and reconciles the linked
// invoice balance — the read side of the M-Pesa flow, distinct from
// the write/initiation (STK push) path that stays in the parent.
//
// The Daraja auth helpers (credentials presence, OAuth token,
// password/timestamp) are pure functions of ConfigService-derived env
// vars with no cross-method instance state, so they are duplicated
// here rather than shared via an awkward back-reference to the parent.
// Behaviour is identical — both services read the same env vars.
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
      (this.config.get<string>('MPESA_ENVIRONMENT') || 'sandbox') ===
      'production'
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

  async checkMpesaStatus(tenantId: string, checkoutRequestId: string) {
    const payment = await this.prisma.payments.findFirst({
      where: { payment_reference: checkoutRequestId, tenant_id: tenantId },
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

    if (!payment) return { status: 'NOT_FOUND', checkoutRequestId };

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
            // Atomic compare-and-swap: only the call that flips 'pending' ->
            // newStatus credits the invoice, so concurrent polls (GET path)
            // cannot double-credit.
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
                });
                if (invoice) {
                  const amt = Math.round(Number(payment.amount) * 100) / 100;
                  const newPaid =
                    Math.round(
                      ((Number(invoice.amount_paid) || 0) + amt) * 100,
                    ) / 100;
                  const total =
                    Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
                  // Atomic, tenant-scoped increment — a concurrent crediting
                  // path (e.g. reconciliation) must not be clobbered by a
                  // read-recompute-overwrite (lost update).
                  await tx.invoices.updateMany({
                    where: { id: invoice.id, tenant_id: tenantId },
                    data: {
                      amount_paid: { increment: amt },
                      status: invoiceStatusForPaid(newPaid, total),
                      updated_at: new Date(),
                    },
                  });
                }
              }
            });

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
