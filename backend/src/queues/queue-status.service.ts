import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** A recent permanently-failed job, trimmed for the admin status view. */
export interface FailedJobSummary {
  id: string;
  queue: string;
  name: string;
  attempts: number;
  last_error: string | null;
  updated_at: Date | null;
}

/** Queue health snapshot returned by GET /queues/status. */
export interface QueueStatus {
  pending: number;
  processing: number;
  failed: number;
  recentFailures: FailedJobSummary[];
}

/**
 * Read-only queue observability. Counts pending/processing/failed rows and
 * surfaces the most recent permanent failures (with their last_error) so an
 * admin can see silently-dead jobs (receipts, report-cards, SMS, imports).
 *
 * Tenant-aware: a tenant admin sees only their tenant's jobs; platform-level
 * callers (no tenantId) see the whole table.
 */
@Injectable()
export class QueueStatusService {
  constructor(private readonly prisma: PrismaService) {}

  async getStatus(
    tenantId?: string,
    failureLimit = 20,
  ): Promise<QueueStatus> {
    const scope = tenantId ? { tenant_id: tenantId } : {};

    const [pending, processing, failed, recent] = await Promise.all([
      this.prisma.job_queue.count({ where: { ...scope, status: 'pending' } }),
      this.prisma.job_queue.count({
        where: { ...scope, status: 'processing' },
      }),
      this.prisma.job_queue.count({ where: { ...scope, status: 'failed' } }),
      this.prisma.job_queue.findMany({
        where: { ...scope, status: 'failed' },
        orderBy: { updated_at: 'desc' },
        take: Math.min(Math.max(failureLimit, 1), 100),
        select: {
          id: true,
          queue: true,
          name: true,
          attempts: true,
          last_error: true,
          updated_at: true,
        },
      }),
    ]);

    return { pending, processing, failed, recentFailures: recent };
  }
}
