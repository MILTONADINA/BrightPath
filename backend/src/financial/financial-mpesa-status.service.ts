import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { classifyMpesaResultCode } from './mpesa-result-code';
import {
  paymentBelongsToParentChildren,
  shapeMpesaStatus,
} from './financial-child-scope.helper';
import {
  getMpesaAccessToken,
  generateMpesaPassword,
} from './financial-mpesa-daraja.helper';
import {
  quarantineProviderConfirmedMpesa,
  settleQueriedMpesaPayment,
} from './financial-mpesa-quarantine.helper';
import { mpesaStatusUnavailable } from './financial-mpesa-status-error.helper';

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
    if (payment.status !== 'pending') {
      return shapeMpesaStatus(payment, payment.status, payment.updated_at);
    }
    if (
      !this.mpesaConsumerKey ||
      !this.mpesaConsumerSecret ||
      !this.mpesaPasskey
    ) {
      throw mpesaStatusUnavailable();
    }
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

      if (!queryRes.ok) throw mpesaStatusUnavailable();
      const queryData = (await queryRes.json()) as {
        ResultCode: string;
        ResultDesc: string;
      };
      const newStatus = classifyMpesaResultCode(queryData.ResultCode);

      if (newStatus !== payment.status) {
        let transitioned: boolean;
        try {
          transitioned = await settleQueriedMpesaPayment(
            this.prisma,
            tenantId,
            payment,
            newStatus,
            queryData.ResultDesc,
          );
        } catch (settlementError) {
          if (newStatus !== 'completed') throw settlementError;
          const quarantinedAt = await quarantineProviderConfirmedMpesa(
            this.prisma,
            tenantId,
            payment,
            queryData.ResultDesc,
            settlementError,
          );
          if (quarantinedAt) {
            return {
              ...shapeMpesaStatus(payment, 'completed', quarantinedAt, {
                daraja_result: queryData.ResultDesc,
              }),
              provider_confirmed: true,
              needs_review: true,
            };
          }
          transitioned = false;
        }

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
      return shapeMpesaStatus(payment, payment.status, payment.updated_at, {
        daraja_result: queryData.ResultDesc,
      });
    } catch {
      // INV-TRUTH-001: an OAuth/network/HTTP/JSON/reconciliation failure is
      // not a confirmed persisted status. Never return it as normal data.
      // INV-SEC-005: neither the checkout reference nor provider/DB prose is
      // copied into the log.
      this.logger.error('M-Pesa status provider query failed');
      throw mpesaStatusUnavailable();
    }
  }
}
