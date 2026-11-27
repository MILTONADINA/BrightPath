import {
  assertTenantAcceptsNewEffects,
  tenantArchivedEffectDenied,
  type TenantEffectKind,
  type TenantEffectRequest,
} from './tenant-effect-gate.helper';
import type { TransitionStore } from './tenant-lifecycle.helper';

/**
 * Feature 14 FR-011 / BP-TENANT-ARCHIVE-AC-001 wiring: adapts the pure
 * archive effect gate (tenant-effect-gate.helper.ts) to each place an
 * archived tenant could otherwise keep producing effects.
 *
 *  - session      : tenant-scoped principal admission (SupabaseGuard), for
 *                   effectful HTTP methods only.
 *  - job          : the durable job drain, after claim and before the handler.
 *  - provider     : the outbound external effect (billed email/SMS delivery),
 *                   before the at-most-once dispatch marker is written.
 *  - local_client : offline sync push/replay and sync delete.
 *
 * Every adapter reads the latest versioned lifecycle transition at effect
 * time, so restore (a later transition out of ARCHIVED) lifts the gate with no
 * cache to clear. A denial throws the existing tenantArchivedEffectDenied and
 * is counted by kind only inside the gate; nothing here logs a tenant id.
 *
 * Reads of audit and recovery state are not effects: safe HTTP methods are
 * admitted by the session adapter and no read path calls these adapters.
 * The reconcile-initiated-effect allowance exists for job and provider only
 * (RECONCILE_ALLOWED_KINDS in the gate); session and local_client always ask
 * for a new effect.
 *
 * ARCHIVE_ALLOWED_FROM is still empty (undecided), so no tenant can reach
 * ARCHIVED today; this wiring is what makes the archive effective once an
 * edge is enabled.
 */

/** Methods that never change state; an archived tenant may still read (audit and recovery included). */
const SAFE_HTTP_METHODS: ReadonlySet<string> = new Set([
  'GET',
  'HEAD',
  'OPTIONS',
]);

/**
 * A job opts into the reconcile allowance only through a server-defined job
 * name carrying this prefix (job names are constants chosen at enqueue time,
 * never request input) plus an ISO `reconcile_initiated_at` in its payload.
 * No such job is registered yet (open question: which reconciliations are
 * authorized); every other job is a new effect.
 */
export const RECONCILE_JOB_NAME_PREFIX = 'reconcile.';

export interface ArchiveGatedSessionRequest {
  method?: string;
  user?: { tenant_id?: string | null } | null;
}

export interface ArchiveGatedJob {
  name?: string;
  payload?: unknown;
  tenant_id?: string | null;
}

/**
 * Session admission. A principal with no tenant (platform operator) is not a
 * tenant-scoped session and is not gated here. A missing lifecycle store is
 * fail-closed: the archive state is unknown, so no effect is admitted.
 */
export async function admitTenantSession(
  db: TransitionStore | undefined,
  request: ArchiveGatedSessionRequest,
  now: Date = new Date(),
): Promise<void> {
  const tenantId = request.user?.tenant_id;
  if (!tenantId) return;
  if (SAFE_HTTP_METHODS.has(String(request.method ?? '').toUpperCase())) return;
  if (!db) throw tenantArchivedEffectDenied('session');
  await assertTenantAcceptsNewEffects(db, tenantId, { kind: 'session' }, now);
}

/** Job drain admission, after claim and before the handler runs. */
export function admitTenantJob(
  db: TransitionStore,
  job: ArchiveGatedJob,
  now: Date = new Date(),
): Promise<void> {
  return admitJobLike(db, 'job', job, now);
}

/** Outbound provider effect admission, before the dispatch marker. */
export function admitTenantProviderEffect(
  db: TransitionStore,
  job: ArchiveGatedJob,
  now: Date = new Date(),
): Promise<void> {
  return admitJobLike(db, 'provider', job, now);
}

/** Offline sync push/replay or delete from a local client. Always a new effect. */
export async function admitTenantLocalClient(
  db: TransitionStore,
  tenantId: string,
  now: Date = new Date(),
): Promise<void> {
  await assertTenantAcceptsNewEffects(
    db,
    tenantId,
    { kind: 'local_client' },
    now,
  );
}

async function admitJobLike(
  db: TransitionStore,
  kind: Extract<TenantEffectKind, 'job' | 'provider'>,
  job: ArchiveGatedJob,
  now: Date,
): Promise<void> {
  // A platform job (no tenant) has no tenant lifecycle to consult. Open
  // question: whether platform jobs acting on an archived tenant's data must
  // name that tenant; until then they carry tenant_id when tenant-scoped.
  if (!job.tenant_id) return;
  await assertTenantAcceptsNewEffects(
    db,
    job.tenant_id,
    jobEffectRequest(kind, job),
    now,
  );
}

/** Exported for the wiring spec: how a job is mapped onto a gate request. */
export function jobEffectRequest(
  kind: Extract<TenantEffectKind, 'job' | 'provider'>,
  job: ArchiveGatedJob,
): TenantEffectRequest {
  if (
    typeof job.name !== 'string' ||
    !job.name.startsWith(RECONCILE_JOB_NAME_PREFIX)
  ) {
    return { kind };
  }
  const payload = job.payload;
  const raw =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>).reconcile_initiated_at
      : undefined;
  const initiatedAt = typeof raw === 'string' ? new Date(raw) : null;
  if (!initiatedAt || Number.isNaN(initiatedAt.getTime())) return { kind };
  return { kind, mode: 'reconcile-initiated-effect', initiatedAt };
}
