import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const TELEMETRY_RETENTION_DAYS = 90;
export const TELEMETRY_PURGE_BATCH = 1000;
export const TELEMETRY_PURGE_MAX_BATCHES = 25;
const BUDGET_MS = 10_000;

export interface TelemetryPurgeResult {
  deleted: number;
  /** True when old rows may remain for a later run. */
  backlog: boolean;
}

/**
 * AC-J056-7: removes request telemetry older than 90 days, across tenants, in
 * bounded batches. Run by the job drain. It never throws: a failed removal is
 * logged and the next run takes the same rows.
 */
@Injectable()
export class RequestTelemetryRetention {
  private readonly logger = new Logger(RequestTelemetryRetention.name);

  constructor(private readonly prisma: PrismaService) {}

  async purge(
    now: Date = new Date(),
    {
      batchSize = TELEMETRY_PURGE_BATCH,
      maxBatches = TELEMETRY_PURGE_MAX_BATCHES,
      clock = Date.now,
    }: {
      batchSize?: number;
      maxBatches?: number;
      clock?: () => number;
    } = {},
  ): Promise<TelemetryPurgeResult> {
    const cutoff = new Date(
      now.getTime() - TELEMETRY_RETENTION_DAYS * 86_400_000,
    );
    const started = clock();
    let deleted = 0;
    let backlog = true;
    try {
      for (let batch = 0; batch < maxBatches && backlog; batch += 1) {
        if (clock() - started >= BUDGET_MS) break;
        const removed = await this.prisma.$executeRaw(Prisma.sql`
          DELETE FROM public.platform_request_telemetry
          WHERE (tenant_id, bucket_start, method, route) IN (
            SELECT tenant_id, bucket_start, method, route
            FROM public.platform_request_telemetry
            WHERE bucket_start < ${cutoff}::timestamptz
            ORDER BY bucket_start
            LIMIT ${batchSize}
            FOR UPDATE SKIP LOCKED
          )`);
        deleted += removed;
        backlog = removed === batchSize;
      }
      this.logger.log(
        `request_telemetry_purge deleted=${deleted} backlog=${backlog}`,
      );
    } catch (error) {
      backlog = true;
      this.logger.warn(
        `request telemetry not purged: ${error instanceof Error ? error.name : 'unknown'}`,
      );
    }
    return { deleted, backlog };
  }
}
