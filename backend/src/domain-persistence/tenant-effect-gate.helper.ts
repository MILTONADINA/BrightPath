import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { archivedTenantAllowsEffect } from '../common/graph-domain-persistence-policy-helper';
import { persistenceNotFound } from './domain-persistence-identity.helper';
import {
  latestTransition,
  type TransitionStore,
} from './tenant-lifecycle.helper';

/**
 * Feature 14 FR-011 / BP-TENANT-ARCHIVE-AC-001: an archived tenant's jobs,
 * sessions, providers and local clients cannot continue NEW effects. The
 * check runs at effect time against the latest versioned lifecycle
 * transition (Failure Modes: "lifecycle check at effect time"), never against
 * a cached flag.
 *
 * Narrow allowance (Edge Cases: "a tenant is archived while a payment
 * reconciliation is in flight ... the narrowly authorized reconciliation of
 * the initiated effect proceeds"): a job or provider effect that RECONCILES an
 * effect initiated strictly before the archive took effect may continue. It
 * never covers a session or a local client (deny by default: the spec names
 * only in-flight reconciliation), and an effect initiated at or after the
 * archive instant is a new effect.
 *
 * Archive never erases pending recovery or audit: reads of audit and
 * recovery state are not effects and are never routed through this gate.
 */
export const TENANT_EFFECT_KINDS = [
  'job',
  'session',
  'provider',
  'local_client',
] as const;
export type TenantEffectKind = (typeof TENANT_EFFECT_KINDS)[number];

/** Kinds that may carry the reconcile-initiated-effect allowance. */
export const RECONCILE_ALLOWED_KINDS: readonly TenantEffectKind[] = [
  'job',
  'provider',
];

export type TenantEffectRequest =
  | { kind: TenantEffectKind; mode?: 'new-effect' }
  | {
      kind: TenantEffectKind;
      mode: 'reconcile-initiated-effect';
      initiatedAt: Date;
    };

export type TenantEffectVerdict =
  | { allowed: true; basis: 'NOT_ARCHIVED' | 'RECONCILE_INITIATED_EFFECT' }
  | { allowed: false; reason: 'TENANT_ARCHIVED' };

interface ArchiveFacts {
  to_state: string;
  effective_at: Date;
}

/** Pure decision over the latest transition; exported for the job/session wiring and tests. */
export function decideTenantEffect(
  latest: ArchiveFacts | null,
  request: TenantEffectRequest,
  now: Date,
): TenantEffectVerdict {
  if (
    latest === null ||
    latest.to_state !== 'ARCHIVED' ||
    latest.effective_at.getTime() > now.getTime()
  ) {
    return { allowed: true, basis: 'NOT_ARCHIVED' };
  }
  if (
    request.mode === 'reconcile-initiated-effect' &&
    RECONCILE_ALLOWED_KINDS.includes(request.kind) &&
    request.initiatedAt instanceof Date &&
    !Number.isNaN(request.initiatedAt.getTime()) &&
    request.initiatedAt.getTime() < latest.effective_at.getTime() &&
    archivedTenantAllowsEffect('RECONCILE_INITIATED_EFFECT')
  ) {
    return { allowed: true, basis: 'RECONCILE_INITIATED_EFFECT' };
  }
  return { allowed: false, reason: 'TENANT_ARCHIVED' };
}

/** `tenant_archive_blocked_effects_total{kind}`: counted by effect kind only, never logged. */
const blocked = new Map<TenantEffectKind, number>();

export function tenantArchiveBlockedEffectsSnapshot(): Record<
  TenantEffectKind,
  number
> {
  return {
    job: blocked.get('job') ?? 0,
    session: blocked.get('session') ?? 0,
    provider: blocked.get('provider') ?? 0,
    local_client: blocked.get('local_client') ?? 0,
  };
}

/** Test seam only. */
export function resetTenantArchiveBlockedEffects(): void {
  blocked.clear();
}

export function tenantArchivedEffectDenied(
  kind: TenantEffectKind,
): DomainException {
  return new DomainException(
    ErrorCode.TENANT_ARCHIVED_EFFECT_DENIED,
    'This organisation is archived; new changes are not accepted',
    { kind },
  );
}

/**
 * Refuse a new effect for an archived tenant. Pass the transaction client of
 * the effect itself so the check and the write see the same snapshot.
 */
export async function assertTenantAcceptsNewEffects(
  db: TransitionStore,
  tenantId: string | null | undefined,
  request: TenantEffectRequest,
  now: Date = new Date(),
): Promise<Extract<TenantEffectVerdict, { allowed: true }>> {
  // No tenant scope is never a wildcard: refuse before any read.
  if (!tenantId) throw persistenceNotFound('Tenant');
  const latest = await latestTransition(db, tenantId);
  const verdict = decideTenantEffect(latest, request, now);
  if (!verdict.allowed) {
    blocked.set(request.kind, (blocked.get(request.kind) ?? 0) + 1);
    throw tenantArchivedEffectDenied(request.kind);
  }
  return verdict;
}
