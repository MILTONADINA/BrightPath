import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { enqueueInTransaction } from './job-outbox.helper';
import {
  dedupeKeyFor,
  GLOBAL_SCOPE_KEY,
  planFires,
  type PlannedFire,
  type TickPolicyVersion,
} from './job-schedule-tick.helper';

export interface ScheduleTickResult {
  policies: number;
  runs: number;
  skipped: number;
  duplicates: number;
}

const VERSION_SELECT = {
  id: true,
  policy_key: true,
  version: true,
  timezone: true,
  local_times: true,
  weekdays: true,
  gap_rule: true,
  repeated_hour_rule: true,
  misfire_rule: true,
  misfire_grace_seconds: true,
  overlap_rule: true,
  enabled: true,
  effective_at: true,
  target_queue: true,
  target_job_name: true,
} satisfies Prisma.job_schedule_policiesSelect;

/**
 * US-95.2 / FR-007..FR-010: turns versioned schedule policies into runs. A
 * Vercel trigger only calls `tick`; correctness lives in the unique run key
 * `(policy_key, policy_version, scope_key, logical_fire_at)`, so overlapping
 * triggers and DST repeats cannot create a second run, and the run's job is
 * inserted in the SAME transaction as the run row (FR-001 outbox).
 */
@Injectable()
export class JobScheduleTickService {
  private readonly logger = new Logger(JobScheduleTickService.name);
  private static readonly MAX_POLICIES = 100;
  private static readonly MAX_FIRES_PER_POLICY = 200;

  constructor(private readonly prisma: PrismaService) {}

  async tick(now: Date = new Date()): Promise<ScheduleTickResult> {
    await this.settleFinishedRuns();
    const keys = await this.prisma.job_schedule_policies.findMany({
      where: { target_queue: { not: null }, effective_at: { lte: now } },
      distinct: ['policy_key'],
      orderBy: { policy_key: 'asc' },
      take: JobScheduleTickService.MAX_POLICIES,
      select: { policy_key: true },
    });
    const result: ScheduleTickResult = {
      policies: keys.length,
      runs: 0,
      skipped: 0,
      duplicates: 0,
    };
    for (const { policy_key } of keys) {
      const planned = await this.planPolicy(policy_key, now);
      for (const p of planned) await this.record(p, result);
    }
    if (result.runs + result.skipped > 0) {
      this.logger.log(
        `metric=schedule_run_total runs=${result.runs} skipped=${result.skipped} duplicates=${result.duplicates}`,
      );
    }
    return result;
  }

  private async planPolicy(
    policyKey: string,
    now: Date,
  ): Promise<PlannedFire[]> {
    const versions: TickPolicyVersion[] =
      await this.prisma.job_schedule_policies.findMany({
        where: { policy_key: policyKey, effective_at: { lte: now } },
        orderBy: { version: 'desc' },
        take: 100,
        select: VERSION_SELECT,
      });
    if (versions.length === 0) return [];
    const last = await this.prisma.job_schedule_runs.findFirst({
      where: { policy_key: policyKey, scope_key: GLOBAL_SCOPE_KEY },
      orderBy: { logical_fire_at: 'desc' },
      select: { logical_fire_at: true },
    });
    const earliest = versions.reduce((a, b) =>
      a.effective_at < b.effective_at ? a : b,
    );
    const from = last
      ? new Date(last.logical_fire_at.getTime() + 1)
      : earliest.effective_at;
    const inFlight = await this.prisma.job_schedule_runs.count({
      where: { policy_key: policyKey, status: 'running' },
    });
    return planFires({
      versions,
      from,
      to: now,
      runInFlight: inFlight > 0,
      maxFires: JobScheduleTickService.MAX_FIRES_PER_POLICY,
    });
  }

  /** One run row per logical fire key; duplicates are absorbed by the key. */
  private async record(
    p: PlannedFire,
    result: ScheduleTickResult,
  ): Promise<void> {
    const v = p.version;
    const skip = p.verdict.action === 'skip' ? p.verdict.reason : null;
    try {
      await this.prisma.$transaction(async (tx) => {
        const run = await tx.job_schedule_runs.create({
          data: {
            policy_key: v.policy_key,
            policy_version: v.version,
            policy_id: v.id,
            scope_tenant_id: null,
            scope_key: GLOBAL_SCOPE_KEY,
            logical_fire_at: p.fire.nominal_at,
            local_key: p.fire.local_key,
            status: skip ? 'skipped' : 'running',
            skip_reason: skip,
            started_at: skip ? null : new Date(),
            finished_at: skip ? new Date() : null,
          },
          select: { id: true },
        });
        if (skip || !v.target_queue || !v.target_job_name) return;
        const job = await enqueueInTransaction(tx, {
          queue: v.target_queue,
          name: v.target_job_name,
          payload: {
            scheduleRunId: run.id,
            policyKey: v.policy_key,
            policyVersion: v.version,
          },
          tenantId: null,
          dedupeKey: dedupeKeyFor(p),
          scheduleRunId: run.id,
        });
        await tx.job_schedule_runs.update({
          where: { id: run.id },
          data: { job_id: job.id },
        });
      });
      if (skip) {
        result.skipped++;
        this.logger.log(
          `metric=schedule_skipped_total reason=${skip} policy=${v.policy_key}@${v.version}`,
        );
      } else result.runs++;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        result.duplicates++;
        return;
      }
      throw error;
    }
  }

  /** Mirror a finished job's terminal status onto its run (bounded). */
  private async settleFinishedRuns(): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      WITH done AS (
        SELECT r.id, j.status AS job_status
        FROM public.job_schedule_runs r
        JOIN public.job_queue j ON j.id = r.job_id
        WHERE r.status = 'running'
          AND j.status IN ('completed', 'failed', 'blocked', 'cancelled')
        LIMIT 500
      )
      UPDATE public.job_schedule_runs r
      SET status = CASE WHEN done.job_status = 'completed' THEN 'completed' ELSE 'failed' END,
          finished_at = now(),
          work_count = r.work_count + 1
      FROM done
      WHERE r.id = done.id
    `);
  }
}
