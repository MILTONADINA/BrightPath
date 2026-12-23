import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { classifyMpesaResultCode } from './mpesa-result-code';
import {
  paymentBelongsToParentChildren,
  readLegacyMpesaStatusPayment,
  readLegacyMpesaStatusPaymentById,
  shapeMpesaStatus,
} from './financial-child-scope.helper';
import {
  getMpesaAccessToken,
  generateMpesaPassword,
} from './financial-mpesa-daraja.helper';
import { settleQueriedMpesaPayment } from './financial-mpesa-quarantine.helper';
import { mpesaStatusUnavailable } from './financial-mpesa-status-error.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

@Injectable()
export class FinancialMpesaStatusService {
  private readonly logger = new Logger(FinancialMpesaStatusService.name);

  private readonly mpesaConsumerKey: string | undefined;
  private readonly mpesaConsumerSecret: string | undefined;
  private readonly mpesaPasskey: string | undefined;
  private readonly mpesaShortcode: string | undefined;
  private readonly mpesaBaseUrl: string | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.mpesaConsumerKey = this.config
      .get<string>('MPESA_CONSUMER_KEY')
      ?.trim();
    this.mpesaConsumerSecret = this.config
      .get<string>('MPESA_CONSUMER_SECRET')
      ?.trim();
    this.mpesaPasskey = this.config.get<string>('MPESA_PASSKEY')?.trim();
    this.mpesaShortcode = this.config.get<string>('MPESA_SHORTCODE')?.trim();
    const environment = this.config.get<string>('MPESA_ENVIRONMENT')?.trim();
    this.mpesaBaseUrl =
      environment === 'production'
        ? 'https://api.safaricom.co.ke'
        : environment === 'sandbox'
          ? 'https://sandbox.safaricom.co.ke'
          : undefined;
  }

  async checkMpesaStatus(
    tenantId: string,
    checkoutRequestId: string,
    parentScopeUserId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const payment = await readLegacyMpesaStatusPayment(
      this.prisma,
      tenantId,
      checkoutRequestId,
      actorScope,
    );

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
      !this.mpesaPasskey ||
      !this.mpesaShortcode ||
      !this.mpesaBaseUrl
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

      // Daraja's STK query ResultCode says only that the request reached a
      // terminal provider state. It does not authenticate the captured amount,
      // currency, account or receipt. A status-only success therefore remains
      // an observation: the signed callback/canonical capture path must settle
      // the ledger with the exact money constituents.
      if (newStatus === 'completed') {
        return {
          ...shapeMpesaStatus(payment, payment.status, payment.updated_at, {
            daraja_result: queryData.ResultDesc,
          }),
          provider_observation: 'status_only',
        };
      }

      if (newStatus !== payment.status) {
        const transitioned = await settleQueriedMpesaPayment(
          this.prisma,
          tenantId,
          payment,
          newStatus,
          queryData.ResultDesc,
          actorScope,
        );

        if (!transitioned) {
          const current = await readLegacyMpesaStatusPaymentById(
            this.prisma,
            tenantId,
            payment.id,
            payment.student_id,
            actorScope,
          );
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
