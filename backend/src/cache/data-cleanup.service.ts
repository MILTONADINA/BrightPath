import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * DataCleanupService — reaper for expiring rows on the hot-path tables
 * (`rate_limit`, `idempotency_keys`). Neither writer ever deletes, and this
 * serverless stack has no Redis TTL, so without a sweep both tables grow
 * forever, degrading ON CONFLICT upsert performance until the fail-CLOSED
 * buckets lock all auth traffic out with 429s.
 *
 * Mirrors the pattern from PaymentCleanupCronController: controlled by a
 * Vercel Cron endpoint, protected by CronSecretGuard, batching deletions
 * to 5 000 rows per invocation so each DELETE acquires only a short lock.
 */
@Injectable()
export class DataCleanupService {
  private readonly logger = new Logger(DataCleanupService.name);
  private static readonly BATCH = 5000;

  constructor(private readonly prisma: PrismaService) {}

  async reapExpired(): Promise<void> {
    const batch = DataCleanupService.BATCH;
    try {
      await this.prisma.$executeRaw(
        Prisma.sql`
          DELETE FROM public.rate_limit
          WHERE ctid IN (
            SELECT ctid FROM public.rate_limit
            WHERE expires_at < now() LIMIT ${batch}
          )
        `,
      );
    } catch (error) {
      this.logger.warn(`Reap rate_limit failed: ${String(error)}`);
    }

    try {
      await this.prisma.$executeRaw(
        Prisma.sql`
          DELETE FROM public.idempotency_keys
          WHERE ctid IN (
            SELECT ctid FROM public.idempotency_keys
            WHERE expires_at < now() LIMIT ${batch}
          )
        `,
      );
    } catch (error) {
      this.logger.warn(`Reap idempotency_keys failed: ${String(error)}`);
    }
  }
}
