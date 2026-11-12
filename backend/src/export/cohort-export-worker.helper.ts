import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  CohortExportPurpose,
  CohortExportState,
} from './api-cohort-export.helper';
import { failExportJob } from './cohort-export-generation.helper';
import { issuanceAgeSignal } from './cohort-export-issuance.helper';
import {
  issueVerifiedDocument,
  type OfficialIssueDeps,
} from './cohort-export-official-issue.helper';

/**
 * BPB-API-COHORT-EXPORT FR-004..FR-009 worker: the trigger that moves a REQUESTED job
 * through SNAPSHOT_BOUND and GENERATING to READY, VERIFIED, PARTIAL or FAILED, and an
 * official VERIFIED job to issued (READY) when an issuer key exists.
 *
 * Claim query (control-plane scan, closed class "export worker claim"): it reads ONLY
 * the id, scope and age columns of export_jobs across tenants, bounded to
 * COHORT_EXPORT_WORKER_BATCH rows, ordered oldest first on export_jobs_state_age_idx.
 * Every later read or write predicates the tenant_id AND organization_id carried on the
 * claimed row; no caller input selects a scope (the route takes no parameters).
 *
 * Outcomes that can never become READY:
 * - a GENERATING job older than its purpose timeout (killed process, hung render) is
 *   FAILED/TIMEOUT before anything else touches it;
 * - a GENERATING job younger than its timeout is left alone (a live invocation owns it);
 * - a purpose with no policy fails PURPOSE_DISABLED (runOnce), and a cancelled job is
 *   already FAILED/CANCELLED so it is never claimed.
 * Every transition is a compare-and-set, so an overlapping invocation cannot double-finish.
 */

export const COHORT_EXPORT_WORKER_BATCH = 100;
/** Stop starting new jobs after this budget so one invocation ends inside its host limit. */
export const COHORT_EXPORT_WORKER_BUDGET_MS = 45_000;
/** Grace beyond the purpose timeout before a GENERATING row is declared stale. */
export const STALE_GENERATING_GRACE_MS = 30_000;
/** FR-009 age-signal threshold for a document waiting in VERIFIED (LB-33, provisional). */
export const ISSUANCE_STUCK_THRESHOLD_SECONDS = 3_600;

export const CLAIMABLE_EXPORT_STATES = [
  'REQUESTED',
  'SNAPSHOT_BOUND',
  'GENERATING',
  'VERIFIED',
] as const;

export interface ClaimedExportJob {
  id: string;
  tenant_id: string;
  organization_id: string;
  requester_id: string;
  purpose: string;
  state: string;
  official_document: boolean;
  state_changed_at: Date;
}

/** The generation entry point (CohortExportGenerationService.runOnce). */
export interface CohortExportRunner {
  runOnce(tenantId: string, exportId: string): Promise<CohortExportState>;
}

export interface CohortExportWorkerDeps extends OfficialIssueDeps {
  runner: CohortExportRunner;
  logger: Pick<Logger, 'warn' | 'error'>;
  budgetMs?: number;
}

export interface CohortExportWorkerSummary {
  scanned: number;
  ready: number;
  verified: number;
  issued: number;
  partial: number;
  failed: number;
  timed_out: number;
  in_flight: number;
  errored: number;
  deferred: number;
  /** FR-009 owned age signal: official documents stuck before issue. */
  issuance_stuck: number;
}

export async function claimExportBatch(
  prisma: PrismaService,
  limit: number = COHORT_EXPORT_WORKER_BATCH,
): Promise<ClaimedExportJob[]> {
  return prisma.export_jobs.findMany({
    where: { state: { in: [...CLAIMABLE_EXPORT_STATES] } },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      requester_id: true,
      purpose: true,
      state: true,
      official_document: true,
      state_changed_at: true,
    },
    orderBy: [{ state_changed_at: 'asc' }, { id: 'asc' }],
    take: Math.min(Math.max(limit, 0), COHORT_EXPORT_WORKER_BATCH),
  });
}

/** Stale = GENERATING longer than the purpose timeout plus grace (or no policy at all). */
export function generatingDisposition(
  job: Pick<ClaimedExportJob, 'state' | 'state_changed_at'>,
  timeoutMs: number | null,
  now: Date,
): 'STALE' | 'IN_FLIGHT' | 'RUN' {
  if (job.state !== 'GENERATING') return 'RUN';
  if (timeoutMs === null) return 'STALE';
  const age = now.getTime() - job.state_changed_at.getTime();
  return age > timeoutMs + STALE_GENERATING_GRACE_MS ? 'STALE' : 'IN_FLIGHT';
}

export function emptySummary(): CohortExportWorkerSummary {
  return {
    scanned: 0,
    ready: 0,
    verified: 0,
    issued: 0,
    partial: 0,
    failed: 0,
    timed_out: 0,
    in_flight: 0,
    errored: 0,
    deferred: 0,
    issuance_stuck: 0,
  };
}

function tally(s: CohortExportWorkerSummary, state: string): void {
  if (state === 'READY') s.ready += 1;
  else if (state === 'VERIFIED') s.verified += 1;
  else if (state === 'PARTIAL') s.partial += 1;
  else if (state === 'FAILED') s.failed += 1;
}

/** Process one claimed job; returns the state it ended in. */
export async function processClaimedJob(
  deps: CohortExportWorkerDeps,
  job: ClaimedExportJob,
  now: Date,
  summary: CohortExportWorkerSummary,
): Promise<void> {
  const policy = deps.policy.forPurpose(job.purpose as CohortExportPurpose);
  const disposition = generatingDisposition(
    job,
    policy ? policy.generation_timeout_ms : null,
    now,
  );
  if (disposition === 'IN_FLIGHT') {
    summary.in_flight += 1;
    return;
  }
  if (disposition === 'STALE') {
    await failExportJob(
      deps.prisma,
      job,
      policy ? 'TIMEOUT' : 'PURPOSE_DISABLED',
    );
    summary.timed_out += 1;
    summary.failed += 1;
    return;
  }
  let state: string = job.state;
  if (state !== 'VERIFIED') {
    state = await deps.runner.runOnce(job.tenant_id, job.id);
  }
  if (state === 'VERIFIED' && job.official_document) {
    const issued = await issueVerifiedDocument(deps, job.tenant_id, job.id);
    if (issued.state === 'READY') {
      summary.issued += 1;
      return;
    }
    if (issued.state === 'FAILED') {
      summary.failed += 1;
      return;
    }
    if (issued.state === 'VERIFIED') {
      const signal = issuanceAgeSignal(
        job.state === 'VERIFIED' ? job.state_changed_at : now,
        now,
        ISSUANCE_STUCK_THRESHOLD_SECONDS,
      );
      if (signal.stuck) {
        summary.issuance_stuck += 1;
        deps.logger.warn(
          `export ${job.id} verified but not issued for ${signal.age_seconds}s (${issued.refusal})`,
        );
      }
    }
  }
  tally(summary, state);
}

/** Drain one bounded batch. Errors on one job are logged and never stop the batch. */
export async function runCohortExportWorker(
  deps: CohortExportWorkerDeps,
): Promise<CohortExportWorkerSummary> {
  const now = deps.now ?? (() => new Date());
  const started = Date.now();
  const budget = deps.budgetMs ?? COHORT_EXPORT_WORKER_BUDGET_MS;
  const summary = emptySummary();
  const batch = await claimExportBatch(deps.prisma);
  summary.scanned = batch.length;
  for (const job of batch) {
    if (Date.now() - started > budget) {
      summary.deferred += 1;
      continue;
    }
    try {
      await processClaimedJob(deps, job, now(), summary);
    } catch (err) {
      summary.errored += 1;
      deps.logger.error(
        `export ${job.id} worker step failed: ${err instanceof Error ? err.name : 'unknown'}`,
      );
    }
  }
  return summary;
}
