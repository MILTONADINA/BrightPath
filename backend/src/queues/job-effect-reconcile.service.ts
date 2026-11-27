import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deadLetterData } from './job-dead-letter.helper';
import {
  operationPolicyFor,
  type JobEffectReconciler,
  type ReconcileOutcome,
} from './job-operation-policy';

export interface ReconcileResult {
  examined: number;
  applied: number;
  retried: number;
  failed: number;
  manual: number;
}

/**
 * FR-005: reconcile step for indeterminate external effects, keyed by the
 * idempotent `effect_id`. Reconciliation happens BEFORE any retry; a timeout
 * was never recorded as success. Operations declared `manual` (no provider
 * status API) stay indeterminate for an operator - they are never retried
 * automatically. Every update is a compare-and-set on `effect_state`.
 */
@Injectable()
export class JobEffectReconcileService {
  private readonly logger = new Logger(JobEffectReconcileService.name);
  private static readonly BATCH = 50;
  private readonly reconcilers = new Map<string, JobEffectReconciler>();

  constructor(private readonly prisma: PrismaService) {}

  /** Register a provider-specific reconciler (sandbox/adapter only). */
  register(reconciler: JobEffectReconciler): void {
    if (operationPolicyFor(reconciler.queue)?.reconcile !== 'reconciler') {
      throw new Error(
        `Queue ${reconciler.queue} does not declare a reconciler`,
      );
    }
    this.reconcilers.set(reconciler.queue, reconciler);
  }

  async reconcilePending(): Promise<ReconcileResult> {
    const rows = await this.prisma.job_queue.findMany({
      where: { effect_state: 'indeterminate', effect_id: { not: null } },
      orderBy: { updated_at: 'asc' },
      take: JobEffectReconcileService.BATCH,
      select: {
        id: true,
        queue: true,
        tenant_id: true,
        effect_id: true,
        attempts: true,
        max_attempts: true,
      },
    });
    const out: ReconcileResult = {
      examined: rows.length,
      applied: 0,
      retried: 0,
      failed: 0,
      manual: 0,
    };
    for (const row of rows) {
      const reconciler = this.reconcilers.get(row.queue);
      if (!reconciler || !row.effect_id) {
        out.manual++;
        continue;
      }
      let outcome: ReconcileOutcome;
      try {
        outcome = await reconciler.reconcile(row.effect_id, row.tenant_id);
      } catch {
        outcome = 'unknown';
      }
      await this.apply(row, outcome, out);
    }
    if (out.examined) {
      this.logger.log(
        `Effect reconcile: applied=${out.applied} retried=${out.retried} failed=${out.failed} manual=${out.manual}`,
      );
    }
    return out;
  }

  private async apply(
    row: {
      id: string;
      attempts: number;
      max_attempts: number;
      tenant_id: string | null;
    },
    outcome: ReconcileOutcome,
    out: ReconcileResult,
  ): Promise<void> {
    if (outcome === 'unknown') {
      out.manual++;
      return;
    }
    const where = {
      id: row.id,
      tenant_id: row.tenant_id,
      effect_state: 'indeterminate',
    };
    if (outcome === 'applied') {
      await this.prisma.job_queue.updateMany({
        where,
        data: {
          status: 'completed',
          effect_state: 'reconciled',
          last_error: null,
          updated_at: new Date(),
        },
      });
      out.applied++;
      return;
    }
    const retry = row.attempts < row.max_attempts;
    await this.prisma.job_queue.updateMany({
      where,
      data: retry
        ? {
            status: 'pending',
            effect_state: 'none',
            run_after: new Date(),
            updated_at: new Date(),
          }
        : {
            ...deadLetterData('EFFECT_NOT_APPLIED_EXHAUSTED'),
            effect_state: 'reconciled',
            last_error: 'JOB.EFFECT.NOT_APPLIED',
            updated_at: new Date(),
          },
    });
    if (retry) out.retried++;
    else out.failed++;
  }
}
