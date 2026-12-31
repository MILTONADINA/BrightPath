import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { PlatformPerformanceDto } from './platform-performance.dto';
import { hourOf } from './request-telemetry.recorder';

const WINDOW_HOURS = 24;
const ROUTE_LIMIT = 100;

interface Sums {
  request_count: number;
  error_count: number;
  latency_total_ms: number;
}

const figures = (row: Sums) => ({
  request_count: Number(row.request_count),
  error_count: Number(row.error_count),
  average_latency_ms: Number(row.request_count)
    ? Math.round(Number(row.latency_total_ms) / Number(row.request_count))
    : null,
});

const sums = Prisma.sql`
  COALESCE(SUM(request_count), 0)::float8 AS request_count,
  COALESCE(SUM(error_count), 0)::float8 AS error_count,
  COALESCE(SUM(latency_total_ms), 0)::float8 AS latency_total_ms`;

/**
 * AC-J056-2: the last 24 hours from the durable store. A platform control-plane
 * read across tenants: it answers no tenant identity, and only the platform
 * operator grant reaches it.
 */
@Injectable()
export class PlatformPerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  async read(now: Date = new Date()): Promise<PlatformPerformanceDto> {
    const since = hourOf(
      new Date(now.getTime() - (WINDOW_HOURS - 1) * 3_600_000),
    );
    const window = Prisma.sql`FROM public.platform_request_telemetry
      WHERE bucket_start >= ${since}::timestamptz`;
    const [totals, hourly, endpoints] = await Promise.all([
      this.prisma.$queryRaw<Sums[]>(Prisma.sql`SELECT ${sums} ${window}`),
      this.prisma.$queryRaw<Array<Sums & { bucket_start: Date }>>(Prisma.sql`
        SELECT bucket_start, ${sums} ${window}
        GROUP BY bucket_start ORDER BY bucket_start LIMIT ${WINDOW_HOURS}`),
      this.prisma.$queryRaw<
        Array<Sums & { method: string; route: string; latency_max_ms: number }>
      >(Prisma.sql`
        SELECT method, route, MAX(latency_max_ms) AS latency_max_ms, ${sums}
        ${window}
        GROUP BY method, route
        ORDER BY SUM(request_count) DESC, route, method
        LIMIT ${ROUTE_LIMIT + 1}`),
    ]);
    const total = figures(
      totals[0] ?? {
        request_count: 0,
        error_count: 0,
        latency_total_ms: 0,
      },
    );
    return {
      window_hours: WINDOW_HOURS,
      ...total,
      hourly: hourly.map((row) => ({
        hour: new Date(row.bucket_start).toISOString(),
        ...figures(row),
      })),
      endpoints: endpoints.slice(0, ROUTE_LIMIT).map((row) => ({
        method: row.method,
        route: row.route,
        ...figures(row),
        max_latency_ms: Number(row.latency_max_ms),
      })),
      endpoints_truncated: endpoints.length > ROUTE_LIMIT,
    };
  }
}
