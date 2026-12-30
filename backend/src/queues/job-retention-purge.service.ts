import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { retentionCutoffs } from '../common/graph-workflow-files-offline-jobs-policy-helper';

export interface RetentionPurgeResult {
  purged: Record<string, number>;
  refused: string[];
  fenced: boolean;
}

/**
 * FR-012: bounded, lease-fenced, idempotent retention purge of terminal job
 * rows (completed | failed | blocked | cancelled).
 *
 * LB-08-RETENTION: no period is defaulted in code. Each queue's period comes
 * from the newest effective row of the append-only `job_retention_policies`;
 * a queue without one is REFUSED (reported, nothing deleted). The purge never
 * touches `pending` / `processing` / `dispatching` rows nor any row whose
 * external effect is still `dispatched` or `indeterminate` (unreconciled).
 * A transaction-scoped advisory lock fences concurrent triggers: a second
 * invocation does nothing. Re-running deletes nothing twice (idempotent).
 */
@Injectable()
export class JobRetentionPurgeService {
  private readonly logger = new Logger(JobRetentionPurgeService.name);
  private static readonly BATCH = 500;
  private static readonly MAX_QUEUES = 50;
  private static readonly LOCK_KEY = 'job-retention-purge';

  constructor(private readonly prisma: PrismaService) {}

  async purge(now: Date = new Date()): Promise<RetentionPurgeResult> {
    const queues = await this.prisma.job_queue.findMany({
      where: {
        status: { in: ['completed', 'failed', 'blocked', 'cancelled'] },
      },
      distinct: ['queue'],
      select: { queue: true },
      take: JobRetentionPurgeService.MAX_QUEUES,
    });
    const result: RetentionPurgeResult = {
      purged: {},
      refused: [],
      fenced: false,
    };
    for (const { queue } of queues) {
      const rule = await this.prisma.job_retention_policies.findFirst({
        where: { queue, effective_at: { lte: now } },
        orderBy: { version: 'desc' },
        select: {
          version: true,
          completed_retention_days: true,
          terminal_retention_days: true,
        },
      });
      if (!rule) {
        result.refused.push(queue);
        continue;
      }
      const deleted = await this.purgeQueue(queue, rule, now);
      if (deleted === null) {
        result.fenced = true;
        break;
      }
      result.purged[queue] = deleted;
      this.logger.log(
        `metric=job_purged_total queue=${queue} count=${deleted} policy_version=${rule.version}`,
      );
    }
    if (result.refused.length) {
      this.logger.warn(
        `Retention purge refused (no versioned policy): ${result.refused.join(',')}`,
      );
    }
    return result;
  }

  /** One bounded batch per queue under the fence; null when another holder runs. */
  private async purgeQueue(
    queue: string,
    rule: { completed_retention_days: number; terminal_retention_days: number },
    now: Date,
  ): Promise<number | null> {
    const { completedBefore, terminalBefore } = retentionCutoffs(rule, now);
    return this.prisma.$transaction(async (tx) => {
      const lock = await tx.$queryRaw<Array<{ held: boolean }>>(Prisma.sql`
        SELECT pg_try_advisory_xact_lock(hashtext(${JobRetentionPurgeService.LOCK_KEY})) AS held
      `);
      if (!lock[0]?.held) return null;
      return tx.$executeRaw(Prisma.sql`
        DELETE FROM public.job_queue
        WHERE id IN (
          SELECT id FROM public.job_queue
          WHERE queue = ${queue}
            AND (effect_state IS NULL OR effect_state IN ('none', 'reconciled'))
            AND (
              (status = 'completed' AND updated_at < ${completedBefore})
              OR (status IN ('failed', 'blocked', 'cancelled') AND updated_at < ${terminalBefore})
            )
          ORDER BY updated_at ASC
          LIMIT ${JobRetentionPurgeService.BATCH}
          FOR UPDATE SKIP LOCKED
        )
      `);
    });
  }
}
