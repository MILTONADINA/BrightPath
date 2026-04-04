import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolves stale PENDING payments that never received a callback.
 *
 * Runs every 5 minutes. For each stale payment:
 * 1. Query the provider API for actual status (M-Pesa, MTN, Airtel)
 * 2. If confirmed COMPLETED → update payment + fee balance
 * 3. If confirmed FAILED → mark as failed
 * 4. If unknown/error → increment retry, check again next cycle
 * 5. After 5 retries → mark NEEDS_REVIEW for human intervention
 */
@Injectable()
export class PaymentCleanupService {
  private readonly logger = new Logger(PaymentCleanupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleStalePendingPayments() {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const stalePayments = await this.prisma.payments.findMany({
      where: {
        status: 'pending',
        created_at: { lt: tenMinutesAgo },
      },
      select: {
        id: true,
        tenant_id: true,
        payment_reference: true,
        payment_method: true,
        created_at: true,
        metadata: true,
        invoice_id: true,
        amount: true,
      },
      take: 50,
    });

    if (stalePayments.length === 0) return;

    this.logger.log(`Found ${stalePayments.length} stale PENDING payments`);

    // Separate payments that have exceeded retries (no HTTP call needed)
    const needsReviewPayments: typeof stalePayments = [];
    const toQuery: typeof stalePayments = [];

    for (const payment of stalePayments) {
      const metadata = (payment.metadata as Record<string, unknown>) || {};
      const retryCount = (metadata.cleanup_retries as number) || 0;
      if (retryCount >= 5) {
        needsReviewPayments.push(payment);
      } else {
        toQuery.push(payment);
      }
    }

    // Batch-update all needs_review payments at once
    if (needsReviewPayments.length > 0) {
      await Promise.all(
        needsReviewPayments.map((payment) => {
          const metadata = (payment.metadata as Record<string, unknown>) || {};
          const retryCount = (metadata.cleanup_retries as number) || 0;
          this.logger.warn(`Payment ${payment.id} → NEEDS_REVIEW after ${retryCount} retries`);
          return this.prisma.payments.update({
            where: { id: payment.id },
            data: {
              status: 'needs_review',
              metadata: { ...metadata, cleanup_retries: retryCount, resolved_at: new Date().toISOString() },
            },
          });
        }),
      );
    }

    // Query providers sequentially (external HTTP calls are inherently sequential)
    // Then collect results for batched DB updates
    const completedPayments: { payment: typeof stalePayments[0]; metadata: Record<string, unknown>; retryCount: number }[] = [];
    const failedPayments: { payment: typeof stalePayments[0]; metadata: Record<string, unknown>; retryCount: number }[] = [];
    const stillPendingPayments: { payment: typeof stalePayments[0]; metadata: Record<string, unknown>; retryCount: number }[] = [];

    for (const payment of toQuery) {
      try {
        const metadata = (payment.metadata as Record<string, unknown>) || {};
        const retryCount = (metadata.cleanup_retries as number) || 0;

        const providerStatus = await this.queryProviderStatus(
          payment.payment_method,
          payment.payment_reference,
        );

        if (providerStatus === 'completed') {
          completedPayments.push({ payment, metadata, retryCount });
        } else if (providerStatus === 'failed') {
          failedPayments.push({ payment, metadata, retryCount });
        } else {
          stillPendingPayments.push({ payment, metadata, retryCount });
        }
      } catch (error) {
        this.logger.error(`Failed to resolve payment ${payment.id}: ${error}`);
      }
    }

    // Process all DB updates in an interactive transaction for idempotency.
    // Using an interactive transaction so we can check updateMany results
    // before incrementing invoice balances — prevents double-crediting if
    // a provider callback already processed the payment between our query
    // and this write.
    if (completedPayments.length > 0 || failedPayments.length > 0 || stillPendingPayments.length > 0) {
      await this.prisma.$transaction(async (tx) => {
        for (const { payment, metadata } of completedPayments) {
          // Idempotency guard: only transition payments still in 'pending' status.
          const result = await tx.payments.updateMany({
            where: { id: payment.id, status: 'pending' },
            data: {
              status: 'completed',
              metadata: { ...metadata, resolved_by: 'cleanup_job', resolved_at: new Date().toISOString() } as unknown as Prisma.InputJsonValue,
            },
          });

          // Only increment invoice if the payment was actually transitioned.
          // result.count === 0 means a callback already processed it.
          if (result.count > 0 && payment.invoice_id) {
            await tx.invoices.update({
              where: { id: payment.invoice_id },
              data: { amount_paid: { increment: Number(payment.amount) } },
            });
            this.logger.log(`Payment ${payment.id} → COMPLETED (confirmed by provider)`);
          } else if (result.count === 0) {
            this.logger.warn(`Payment ${payment.id} — skipped, no longer pending (already processed)`);
          }
        }

        for (const { payment, metadata, retryCount } of failedPayments) {
          await tx.payments.updateMany({
            where: { id: payment.id, status: 'pending' },
            data: {
              status: 'failed',
              metadata: { ...metadata, cleanup_retries: retryCount + 1, failed_reason: 'Provider confirmed failure', resolved_at: new Date().toISOString() } as unknown as Prisma.InputJsonValue,
            },
          });
          this.logger.log(`Payment ${payment.id} → FAILED (confirmed by provider)`);
        }

        for (const { payment, metadata, retryCount } of stillPendingPayments) {
          await tx.payments.update({
            where: { id: payment.id },
            data: {
              metadata: { ...metadata, cleanup_retries: retryCount + 1 },
            },
          });
          this.logger.log(`Payment ${payment.id} — still pending, retry ${retryCount + 1}/5`);
        }
      });

      // Log resolutions after the transaction succeeds
      await Promise.all([
        ...completedPayments.map(({ payment, retryCount }) =>
          this.logResolution(payment, 'completed', retryCount),
        ),
        ...failedPayments.map(({ payment, retryCount }) =>
          this.logResolution(payment, 'failed', retryCount),
        ),
      ]);
    }
  }

  /**
   * Query payment provider API for actual transaction status.
   * Returns: 'completed' | 'failed' | 'pending' | 'unknown'
   */
  private async queryProviderStatus(
    method: string | null,
    reference: string | null,
  ): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    if (!reference) return 'unknown';
    const m = (method || '').toLowerCase();

    try {
      if (m.includes('mpesa') || m.includes('m-pesa')) {
        return await this.queryMpesaStatus(reference);
      }
      if (m.includes('mtn') || m.includes('momo')) {
        return await this.queryMtnStatus(reference);
      }
      if (m.includes('airtel')) {
        return await this.queryAirtelStatus(reference);
      }
    } catch (e) {
      this.logger.warn(`Provider status query failed for ${m}/${reference}: ${e}`);
    }

    return 'unknown';
  }

  private async queryMpesaStatus(checkoutRequestId: string): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    const consumerKey = this.config.get('MPESA_CONSUMER_KEY');
    const consumerSecret = this.config.get('MPESA_CONSUMER_SECRET');
    const env = this.config.get('MPESA_ENVIRONMENT', 'sandbox');
    if (!consumerKey || !consumerSecret) return 'unknown';

    const baseUrl = env === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';

    // Get OAuth token
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const tokenRes = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    // Query STK status
    const shortcode = this.config.get('MPESA_SHORTCODE', '174379');
    const passkey = this.config.get('MPESA_PASSKEY', '');
    const timestamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(0, 14);
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    const res = await fetch(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ BusinessShortCode: shortcode, Password: password, Timestamp: timestamp, CheckoutRequestID: checkoutRequestId }),
    });
    const data = (await res.json()) as { ResultCode?: string | number };
    const code = String(data.ResultCode ?? '');
    if (code === '0') return 'completed';
    if (code === '1032' || code === '1037') return 'failed';
    return 'pending';
  }

  private async queryMtnStatus(referenceId: string): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    const subscriptionKey = this.config.get('MTN_COLLECTION_SUBSCRIPTION_KEY');
    const env = this.config.get('MTN_TARGET_ENVIRONMENT', 'sandbox');
    if (!subscriptionKey) return 'unknown';

    const baseUrl = env === 'production'
      ? 'https://proxy.momoapi.mtn.com'
      : 'https://sandbox.momodeveloper.mtn.com';

    const res = await fetch(`${baseUrl}/collection/v1_0/requesttopay/${referenceId}`, {
      headers: {
        'Ocp-Apim-Subscription-Key': subscriptionKey,
        'X-Target-Environment': env,
      },
    });
    const data = (await res.json()) as { status?: string };
    if (data.status === 'SUCCESSFUL') return 'completed';
    if (data.status === 'FAILED') return 'failed';
    return 'pending';
  }

  private async queryAirtelStatus(transactionId: string): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    const clientId = this.config.get('AIRTEL_CLIENT_ID');
    const clientSecret = this.config.get('AIRTEL_CLIENT_SECRET');
    const env = this.config.get('AIRTEL_ENVIRONMENT', 'sandbox');
    if (!clientId || !clientSecret) return 'unknown';

    const baseUrl = env === 'production'
      ? 'https://openapi.airtel.africa'
      : 'https://openapiuat.airtel.africa';

    // OAuth token
    const tokenRes = await fetch(`${baseUrl}/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, grant_type: 'client_credentials' }),
    });
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    const res = await fetch(`${baseUrl}/merchant/v1/payments/${transactionId}`, {
      headers: { Authorization: `Bearer ${access_token}`, 'X-Country': 'KE', 'X-Currency': 'KES' },
    });
    const data = (await res.json()) as { data?: { transaction?: { status?: string } } };
    const status = data.data?.transaction?.status?.toUpperCase();
    if (status === 'TS' || status === 'SUCCESS') return 'completed';
    if (status === 'TF' || status === 'FAILED') return 'failed';
    return 'pending';
  }

  private async logResolution(
    payment: { id: string; tenant_id: string; payment_reference: string | null; payment_method: string | null },
    newStatus: string,
    retryCount: number,
  ) {
    await this.prisma.payment_history.create({
      data: {
        tenant_id: payment.tenant_id,
        payment_id: payment.id,
        action: 'auto_cleanup',
        old_status: 'pending',
        new_status: newStatus,
        notes: `Cleanup job: ${payment.payment_method} ref=${payment.payment_reference}, retries=${retryCount}`,
      },
    });
  }
}
