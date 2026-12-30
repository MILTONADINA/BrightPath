import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_PLATFORM_CHAIN_SCOPE,
  auditChainScope,
  type AuditCheckpointRef,
  type AuditVerification,
} from '../common/graph-security-audit-policy-helper';
import type {
  AuditCheckpointMirror,
  AuditCheckpointSigner,
} from './audit-checkpoint.port';
import {
  AUDIT_SEAL_BATCH,
  latestAuditCheckpoint,
  readChainHead,
  sealPendingAuditFacts,
  writeAuditCheckpoint,
} from './audit-chain.helper';
import {
  latestPlatformAuditCheckpoint,
  readPlatformChainHead,
  sealPendingPlatformAuditFacts,
  verifyPlatformLiveRange,
  writePlatformAuditCheckpoint,
} from './audit-platform-chain.helper';
import type { AuditVerifyService } from './audit-verify.service';
import type { AuditIntegrityAlertService } from './audit-integrity-alert.service';

/**
 * FR-008 detection SLO (LB-33 provisional, OWNER-OPS-001 pending): checkpoint
 * every 1,000 facts or 5 minutes whichever first, verifier every 15 minutes,
 * detect and page within 30 minutes; page when a checkpoint is older than
 * twice its cadence (Observability & Operations). Values are planning
 * targets, never claims; the measured value is profile evidence.
 */
export const AUDIT_INTEGRITY_CADENCE = Object.freeze({
  checkpointEveryFacts: 1_000,
  checkpointMaxAgeMs: 5 * 60_000,
  checkpointAgeAlertSeconds: 2 * 5 * 60,
  /** Chain scopes visited per invocation (platform first, then stalest tenants). */
  scopesPerInvocation: 50,
  /** Seal batches per scope per invocation (each AUDIT_SEAL_BATCH facts). */
  sealBatchesPerScope: 4,
  /** Stop starting new scopes after this; the function limit is 300 s. */
  budgetMs: 120_000,
  /** Crash-safe lease: longer than the budget, shorter than the 15-min period. */
  leaseTtlSeconds: 5 * 60,
});

export const AUDIT_INTEGRITY_LEASE_KEY = 'audit-integrity';

export interface AuditIntegrityLogger {
  log(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export interface AuditIntegrityPassDeps {
  prisma: PrismaService;
  signer: AuditCheckpointSigner;
  mirror: AuditCheckpointMirror;
  verify: Pick<AuditVerifyService, 'verifyLiveRange'>;
  alerts: Pick<AuditIntegrityAlertService, 'recordRun'>;
  logger: AuditIntegrityLogger;
  now?: () => number;
  holder?: string;
}

/** A chain to visit: a tenant chain, or the platform chain (tenantId null). */
export interface AuditChainTarget {
  chainScope: string;
  tenantId: string | null;
}

export type AuditCheckpointStatus =
  'WRITTEN' | 'CURRENT' | 'NOT_DUE' | 'UNAVAILABLE';

export interface AuditScopePassResult {
  chain_scope: string;
  sealed: number;
  checkpoint_status: AuditCheckpointStatus;
  audit_checkpoint_age_seconds: number | null;
  checkpoint_stale: boolean;
  result: AuditVerification['status'] | 'ERROR';
  break_class: string | null;
  break_sequence: number | null;
}

export interface AuditIntegrityPassSummary {
  ok: true;
  lease: 'ACQUIRED' | 'HELD_ELSEWHERE';
  scopes: number;
  sealed: number;
  checkpoints_written: number;
  verified: number;
  audit_integrity_break_total: number;
  errors: number;
  stale_checkpoints: number;
  max_checkpoint_age_seconds: number | null;
}

/**
 * One holder at a time across concurrent cron invocations and instances. The
 * conditional upsert only takes an expired (or absent) lease, atomically.
 */
export async function acquireAuditIntegrityLease(
  prisma: PrismaService,
  holder: string,
  ttlSeconds: number,
): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ holder: string }[]>`
    INSERT INTO public.audit_integrity_leases (lease_key, holder, acquired_at, expires_at)
    VALUES (${AUDIT_INTEGRITY_LEASE_KEY}, ${holder}, now(), now() + ${ttlSeconds}::int * interval '1 second')
    ON CONFLICT (lease_key) DO UPDATE
       SET holder = EXCLUDED.holder, acquired_at = EXCLUDED.acquired_at, expires_at = EXCLUDED.expires_at
     WHERE public.audit_integrity_leases.expires_at <= now()
    RETURNING holder`;
  return rows.length === 1 && rows[0].holder === holder;
}

export async function releaseAuditIntegrityLease(
  prisma: PrismaService,
  holder: string,
) {
  await prisma.$executeRaw`
    UPDATE public.audit_integrity_leases SET expires_at = now()
     WHERE lease_key = ${AUDIT_INTEGRITY_LEASE_KEY} AND holder = ${holder}`;
}

/**
 * Bounded target batch: the platform chain always, then the tenants that hold
 * a chain or unsealed authoritative facts, stalest scheduled run first so no
 * tenant is starved. Tenant predicates are explicit on every join.
 */
export async function selectAuditChainTargets(
  prisma: PrismaService,
  limit: number,
): Promise<AuditChainTarget[]> {
  const tenantSlots = Math.max(0, Math.min(limit, 100) - 1);
  const rows = tenantSlots
    ? await prisma.$queryRaw<{ tenant_id: string }[]>`
        SELECT t.id::text AS tenant_id
          FROM public.tenants t
          LEFT JOIN LATERAL (
            SELECT max(r.created_at) AS last_run FROM public.audit_verification_runs r
             WHERE r.chain_scope = t.id::text AND r.tenant_id = t.id AND r.mode = 'SCHEDULED'
          ) lr ON true
         WHERE EXISTS (SELECT 1 FROM public.audit_chain_heads h
                        WHERE h.chain_scope = t.id::text AND h.tenant_id = t.id)
            OR EXISTS (SELECT 1 FROM public.audit_logs l
                        WHERE l.tenant_id = t.id AND l.sequence IS NULL
                          AND l.fact_class = 'AUTHORITATIVE')
         ORDER BY lr.last_run ASC NULLS FIRST, t.id ASC
         LIMIT ${tenantSlots}`
    : [];
  return [
    { chainScope: AUDIT_PLATFORM_CHAIN_SCOPE, tenantId: null },
    ...rows.map((r) => ({
      chainScope: auditChainScope(r.tenant_id),
      tenantId: r.tenant_id,
    })),
  ];
}

async function sealScope(
  prisma: PrismaService,
  target: AuditChainTarget,
): Promise<number> {
  let sealed = 0;
  for (let i = 0; i < AUDIT_INTEGRITY_CADENCE.sealBatchesPerScope; i += 1) {
    const n = target.tenantId
      ? await sealPendingAuditFacts(prisma, target.tenantId)
      : await sealPendingPlatformAuditFacts(prisma);
    sealed += n;
    if (n < AUDIT_SEAL_BATCH) break;
  }
  return sealed;
}

/** True when the cadence (1,000 facts or 5 minutes) calls for a checkpoint. */
export function auditCheckpointDue(
  headSequence: number,
  latest: Pick<AuditCheckpointRef, 'through_sequence' | 'created_at'> | null,
  nowMs: number,
): boolean {
  const since = headSequence - (latest?.through_sequence ?? 0);
  if (since <= 0) return false;
  if (!latest || since >= AUDIT_INTEGRITY_CADENCE.checkpointEveryFacts)
    return true;
  return (
    nowMs - Date.parse(latest.created_at) >=
    AUDIT_INTEGRITY_CADENCE.checkpointMaxAgeMs
  );
}

async function checkpointScope(
  deps: AuditIntegrityPassDeps,
  target: AuditChainTarget,
  nowMs: number,
) {
  const { prisma, signer, mirror } = deps;
  const head = target.tenantId
    ? await readChainHead(prisma, target.tenantId)
    : await readPlatformChainHead(prisma);
  let latest = target.tenantId
    ? await latestAuditCheckpoint(prisma, target.tenantId)
    : await latestPlatformAuditCheckpoint(prisma);
  let status: AuditCheckpointStatus =
    latest && latest.through_sequence >= head.lastSequence
      ? 'CURRENT'
      : 'NOT_DUE';
  if (auditCheckpointDue(head.lastSequence, latest, nowMs)) {
    try {
      const written = target.tenantId
        ? await writeAuditCheckpoint(prisma, signer, mirror, target.tenantId)
        : await writePlatformAuditCheckpoint(prisma, signer, mirror);
      if (written) latest = written;
      status = written ? 'WRITTEN' : 'UNAVAILABLE';
    } catch {
      // Checkpoint store outage: facts keep appending, the backlog is tracked.
      status = 'UNAVAILABLE';
    }
  }
  const age = latest
    ? Math.max(0, Math.round((nowMs - Date.parse(latest.created_at)) / 1000))
    : null;
  const uncovered = head.lastSequence - (latest?.through_sequence ?? 0) > 0;
  const stale =
    uncovered &&
    (age === null || age > AUDIT_INTEGRITY_CADENCE.checkpointAgeAlertSeconds);
  return { head, status, age, stale };
}

async function nextScheduledFrom(
  prisma: PrismaService,
  target: AuditChainTarget,
  headSequence: number,
) {
  const lastRun = await prisma.audit_verification_runs.findFirst({
    where: {
      chain_scope: target.chainScope,
      tenant_id: target.tenantId,
      mode: 'SCHEDULED',
    },
    orderBy: { created_at: 'desc' },
    select: { through_sequence: true },
  });
  const next = lastRun ? Number(lastRun.through_sequence) + 1 : 1;
  // Wrap to the start so every retained fact is re-verified over time.
  return next > headSequence ? 1 : next;
}

/** Seal, checkpoint on cadence, verify the next bounded window. Never repairs. */
export async function runAuditIntegrityScope(
  deps: AuditIntegrityPassDeps,
  target: AuditChainTarget,
  nowMs: number,
): Promise<AuditScopePassResult> {
  const sealed = await sealScope(deps.prisma, target);
  const cp = await checkpointScope(deps, target, nowMs);
  const from = await nextScheduledFrom(
    deps.prisma,
    target,
    cp.head.lastSequence,
  );
  let result: AuditVerification;
  if (target.tenantId) {
    // Records the run and pages on a break (AuditIntegrityAlertService).
    result = await deps.verify.verifyLiveRange(
      target.tenantId,
      from,
      cp.head.lastSequence,
      'SCHEDULED',
    );
  } else {
    const platform = await verifyPlatformLiveRange(
      deps.prisma,
      deps.signer,
      deps.mirror,
      from,
      cp.head.lastSequence,
    );
    result = platform.result;
    await deps.alerts.recordRun(null, 'SCHEDULED', platform.range, result);
  }
  const broken = result.status === 'BROKEN' ? result : null;
  return {
    chain_scope: target.chainScope,
    sealed,
    checkpoint_status: cp.status,
    audit_checkpoint_age_seconds: cp.age,
    checkpoint_stale: cp.stale,
    result: result.status,
    break_class: broken ? broken.break_class : null,
    break_sequence: broken ? broken.sequence : null,
  };
}

/**
 * The scheduled integrity pass (FR-008). Holds the lease, visits a bounded
 * batch of chains within the time budget and logs one structured line per
 * chain plus a summary carrying `audit_checkpoint_age_seconds` and
 * `audit_integrity_break_total`. Lines carry scope, sequence and class only,
 * never a payload. One failing chain never stops the others.
 */
export async function runAuditIntegrityPass(
  deps: AuditIntegrityPassDeps,
): Promise<AuditIntegrityPassSummary> {
  const now = deps.now ?? Date.now;
  const holder = deps.holder ?? randomUUID();
  const summary: AuditIntegrityPassSummary = {
    ok: true,
    lease: 'HELD_ELSEWHERE',
    scopes: 0,
    sealed: 0,
    checkpoints_written: 0,
    verified: 0,
    audit_integrity_break_total: 0,
    errors: 0,
    stale_checkpoints: 0,
    max_checkpoint_age_seconds: null,
  };
  if (
    !(await acquireAuditIntegrityLease(
      deps.prisma,
      holder,
      AUDIT_INTEGRITY_CADENCE.leaseTtlSeconds,
    ))
  ) {
    deps.logger.log(
      JSON.stringify({
        event: 'audit.integrity.pass.skipped',
        reason: 'LEASE_HELD',
      }),
    );
    return summary;
  }
  summary.lease = 'ACQUIRED';
  const started = now();
  try {
    const targets = await selectAuditChainTargets(
      deps.prisma,
      AUDIT_INTEGRITY_CADENCE.scopesPerInvocation,
    );
    for (const target of targets) {
      if (now() - started > AUDIT_INTEGRITY_CADENCE.budgetMs) break;
      summary.scopes += 1;
      try {
        const r = await runAuditIntegrityScope(deps, target, now());
        summary.sealed += r.sealed;
        if (r.checkpoint_status === 'WRITTEN') summary.checkpoints_written += 1;
        if (r.result === 'VERIFIED') summary.verified += 1;
        if (r.result === 'BROKEN') summary.audit_integrity_break_total += 1;
        if (r.checkpoint_stale) summary.stale_checkpoints += 1;
        if (r.audit_checkpoint_age_seconds !== null) {
          summary.max_checkpoint_age_seconds = Math.max(
            summary.max_checkpoint_age_seconds ?? 0,
            r.audit_checkpoint_age_seconds,
          );
        }
        deps.logger.log(
          JSON.stringify({ event: 'audit.integrity.scope', ...r }),
        );
      } catch (err) {
        summary.errors += 1;
        deps.logger.error(
          JSON.stringify({
            event: 'audit.integrity.scope.failed',
            metric: 'audit_verify_total',
            result: 'ERROR',
            chain_scope: target.chainScope,
            error: err instanceof Error ? err.name : 'Error',
          }),
        );
      }
    }
  } finally {
    await releaseAuditIntegrityLease(deps.prisma, holder).catch(
      () => undefined,
    );
  }
  if (summary.stale_checkpoints > 0) {
    deps.logger.error(
      JSON.stringify({
        event: 'audit.checkpoint.stale',
        alert: 'PAGE',
        metric: 'audit_checkpoint_age_seconds',
        threshold_seconds: AUDIT_INTEGRITY_CADENCE.checkpointAgeAlertSeconds,
        stale_scopes: summary.stale_checkpoints,
        max_checkpoint_age_seconds: summary.max_checkpoint_age_seconds,
      }),
    );
  }
  deps.logger.log(
    JSON.stringify({ event: 'audit.integrity.pass', ...summary }),
  );
  return summary;
}
