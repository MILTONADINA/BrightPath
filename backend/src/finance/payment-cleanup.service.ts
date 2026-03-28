import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolves stale PENDING payments that never received a callback.
 *
 * Runs every 5 minutes. For each payment:
 * - If older than 10 minutes and still PENDING → mark FAILED
 * - If retry_count > 5 → mark NEEDS_REVIEW
 *
 * Provider status queries (Daraja STK Query, MTN GET, Airtel GET) are
 * deferred to Phase 3 — requires provider credentials in backend env.
 * Currently the Edge Functions handle initiation and callbacks.
 * This job is a safety net for callbacks that never arrive.
 */
@Injectable()
export class PaymentCleanupService {
  private readonly logger = new Logger(PaymentCleanupService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleStalePendingPayments() {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    // Find all stale pending payments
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
      },
      take: 50, // Process in batches
    });

    if (stalePayments.length === 0) return;

    this.logger.log(`Found ${stalePayments.length} stale PENDING payments`);

    for (const payment of stalePayments) {
      try {
        // Parse retry count from metadata
        const metadata = (payment.metadata as Record<string, unknown>) || {};
        const retryCount = (metadata.cleanup_retries as number) || 0;

        if (retryCount >= 5) {
          // Exceeded max retries — needs human review
          await this.prisma.payments.update({
            where: { id: payment.id },
            data: {
              status: 'needs_review',
              metadata: { ...metadata, cleanup_retries: retryCount, resolved_at: new Date().toISOString() },
            },
          });

          this.logger.warn(
            `Payment ${payment.id} marked NEEDS_REVIEW after ${retryCount} cleanup retries`,
          );
          continue;
        }

        // Mark as failed — callback never arrived within 10 minutes
        // A real provider status query would go here in Phase 3
        await this.prisma.payments.update({
          where: { id: payment.id },
          data: {
            status: 'failed',
            metadata: {
              ...metadata,
              cleanup_retries: retryCount + 1,
              failed_reason: 'Payment callback not received within 10 minutes',
              resolved_at: new Date().toISOString(),
            },
          },
        });

        // Log the resolution
        await this.prisma.payment_history.create({
          data: {
            tenant_id: payment.tenant_id,
            payment_id: payment.id,
            action: 'auto_cleanup',
            old_status: 'pending',
            new_status: 'failed',
            notes: `Stale payment resolved by cleanup job. Reference: ${payment.payment_reference || 'none'}`,
          },
        });

        this.logger.log(
          `Payment ${payment.id} resolved: pending → failed (${payment.payment_method}, ref: ${payment.payment_reference})`,
        );
      } catch (error) {
        this.logger.error(`Failed to resolve payment ${payment.id}: ${error}`);
      }
    }
  }
}
