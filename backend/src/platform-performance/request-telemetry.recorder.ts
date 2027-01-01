import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface RequestSample {
  tenantId: string;
  method: string;
  /** The route template, never the address that was asked. */
  route: string;
  status: number;
  latencyMs: number;
  at: Date;
}

export const hourOf = (at: Date): Date => {
  const hour = new Date(at);
  hour.setUTCMinutes(0, 0, 0);
  return hour;
};

/**
 * AC-J056-1: one atomic addition to the durable row, so no instance holds a
 * count of its own. A failed write is logged and never reaches the response.
 */
@Injectable()
export class RequestTelemetryRecorder {
  private readonly logger = new Logger(RequestTelemetryRecorder.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(sample: RequestSample): Promise<void> {
    const failed = sample.status >= 500 ? 1 : 0;
    const latency = Math.max(0, Math.round(sample.latencyMs));
    try {
      await this.prisma.$executeRaw(Prisma.sql`
        INSERT INTO public.platform_request_telemetry AS t
          (tenant_id, bucket_start, method, route,
           request_count, error_count, latency_total_ms, latency_max_ms)
        VALUES (${sample.tenantId}::uuid, ${hourOf(sample.at)}::timestamptz,
          ${sample.method}, ${sample.route.slice(0, 300)},
          1, ${failed}, ${latency}, ${latency})
        ON CONFLICT (tenant_id, bucket_start, method, route) DO UPDATE SET
          request_count = t.request_count + 1,
          error_count = t.error_count + EXCLUDED.error_count,
          latency_total_ms = t.latency_total_ms + EXCLUDED.latency_total_ms,
          latency_max_ms = GREATEST(t.latency_max_ms, EXCLUDED.latency_max_ms)`);
    } catch (error) {
      this.logger.warn(
        `request telemetry not stored: ${error instanceof Error ? error.name : 'unknown'}`,
      );
    }
  }
}
