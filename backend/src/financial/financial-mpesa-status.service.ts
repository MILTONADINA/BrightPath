import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { creditInvoice } from '../finance/credit-invoice';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';
import { classifyMpesaResultCode } from './mpesa-result-code';
import {
  paymentBelongsToParentChildren,
  shapeMpesaStatus,
} from './financial-child-scope.helper';
import {
  getMpesaAccessToken,
  generateMpesaPassword,
} from './financial-mpesa-daraja.helper';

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

  async checkMpesaStatus(
    tenantId: string,
    checkoutRequestId: string,
    parentScopeUserId?: string,
  ) {
    const payment = await this.prisma.payments.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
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
        const accessToken = await getMpesaAccessToken(
          this.mpesaBaseUrl,
          this.mpesaConsumerKey,
          this.mpesaConsumerSecret,
        );
        const { timestamp, password } = generateMpesaPassword(
          this.mpesaShortcode,
          this.mpesaPasskey,
        );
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
            signal: AbortSignal.timeout(15000),
          },
        );

        if (queryRes.ok) {
          const queryData = (await queryRes.json()) as {
            ResultCode: string;
            ResultDesc: string;
          };
          const newStatus = classifyMpesaResultCode(queryData.ResultCode);

          if (newStatus !== payment.status) {
            const transitioned = await this.prisma.$transaction(async (tx) => {
              const flip = await tx.payments.updateMany({
                where: {
                  id: payment.id,
                  tenant_id: tenantId,
                  status: 'pending',
                  deleted_at: null,
                },
                data: {
                  status: newStatus,
                  notes: `Daraja result: ${queryData.ResultDesc}`,
                  updated_at: new Date(),
                },
              });
              if (flip.count === 0) return false;
              if (newStatus === 'completed' && payment.invoice_id) {
                const invoice = await tx.invoices.findFirst({
                  where: { id: payment.invoice_id, tenant_id: tenantId },
                  select: { id: true, status: true },
                });
                const terminal =
                  !!invoice?.status &&
                  TERMINAL_CREDIT_STATUSES.includes(
                    String(invoice.status).toLowerCase(),
                  );
                if (!invoice || terminal) {
                  throw new ConflictException(
                    `Invoice ${payment.invoice_id} cannot receive the completed M-Pesa payment`,
                  );
                }
                const credited = await creditInvoice(
                  tx,
                  tenantId,
                  invoice.id,
                  payment.amount,
                );
                if (credited === null) {
                  throw new ConflictException(
                    `Invoice ${invoice.id} changed while the M-Pesa payment was completing`,
                  );
                }
              }
              return true;
            });

            if (!transitioned) {
              const current = await this.prisma.payments.findFirst({
                where: {
                  id: payment.id,
                  tenant_id: tenantId,
                  deleted_at: null,
                },
                select: { status: true, updated_at: true },
              });
              return shapeMpesaStatus(
                payment,
                current?.status ?? payment.status,
                current?.updated_at ?? payment.updated_at,
              );
            }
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
