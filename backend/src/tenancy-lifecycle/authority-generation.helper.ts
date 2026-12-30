import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Feature 36 FR-003 (BP-REVOCATION-001): durable authority generation.
 *
 * One row per tenant (subject_kind 'tenant', subject_id = tenant id) and one
 * per principal inside that tenant (subject_kind 'principal'). A missing row is
 * generation 0. Every revocation or narrowing bumps the matching row in the
 * SAME transaction as the change, so a warm instance on any Vercel host sees
 * the new value at its next protected boundary. Generations only ever rise; a
 * database trigger refuses a decrease or a delete (restore isolation).
 */

/** Closed catalogue of the authority conditions whose loss must be visible everywhere. */
export const AUTHORITY_REVOCATION_REASONS = [
  'ROLE',
  'ASSIGNMENT',
  'LEARNER_RELATIONSHIP',
  'SUBSCRIPTION',
  'MFA_ELEVATION',
  'SCHOOL_SCOPE',
  'PROFILE_PERMISSION',
  'TENANT_RESTRICTION',
] as const;

export type AuthorityRevocationReason =
  (typeof AUTHORITY_REVOCATION_REASONS)[number];

/**
 * Reasons that withdraw authority from every principal of the tenant at once.
 * They must bump the tenant row; a principal-only bump would leave the rest of
 * the tenant authorized.
 */
export const TENANT_WIDE_REASONS: ReadonlySet<AuthorityRevocationReason> =
  new Set<AuthorityRevocationReason>(['SUBSCRIPTION', 'TENANT_RESTRICTION']);

export type AuthoritySubjectKind = 'tenant' | 'principal';

/** The committed generation pair a decision was (or must be) made against. */
export interface AuthoritySnapshot {
  tenantId: string;
  principalId: string;
  tenantGeneration: bigint;
  principalGeneration: bigint;
}

/**
 * A protected scope. A leaf scope names its ADR-006 school organization; a
 * tenant scope is an explicit, separately named class. A null organization is
 * never a wildcard, so there is no "leaf with no organization".
 */
export type AuthorityScope =
  | { kind: 'leaf'; tenantId: string; organizationId: string }
  | { kind: 'tenant'; tenantId: string };

/** The authenticated principal as the backend resolved it (never client-supplied). */
export interface AuthorityPrincipal {
  userId: string;
  tenantId: string | null | undefined;
}

export interface AuthorityGenerationRow {
  subject_kind: string;
  subject_id: string;
  generation: bigint;
}

/** Build the committed snapshot from at most two rows; absent rows are generation 0. */
export function snapshotFromRows(
  tenantId: string,
  principalId: string,
  rows: AuthorityGenerationRow[],
): AuthoritySnapshot {
  let tenantGeneration = BigInt(0);
  let principalGeneration = BigInt(0);
  for (const row of rows) {
    if (row.subject_kind === 'tenant' && row.subject_id === tenantId) {
      tenantGeneration = BigInt(row.generation);
    } else if (
      row.subject_kind === 'principal' &&
      row.subject_id === principalId
    ) {
      principalGeneration = BigInt(row.generation);
    }
  }
  return { tenantId, principalId, tenantGeneration, principalGeneration };
}

/**
 * A decision made against `observed` is still current only when it matches the
 * committed pair exactly. Older means revoked since; newer cannot happen
 * honestly (forged hint or rolled-back store) and is treated as stale too.
 */
export function isSnapshotCurrent(
  observed: AuthoritySnapshot,
  committed: AuthoritySnapshot,
): boolean {
  return (
    observed.tenantId === committed.tenantId &&
    observed.principalId === committed.principalId &&
    observed.tenantGeneration === committed.tenantGeneration &&
    observed.principalGeneration === committed.principalGeneration
  );
}

/**
 * A cache entry is a hint stamped with the snapshot it was derived from. It is
 * usable only while that snapshot is still the committed one; otherwise the
 * caller must re-read the authority source. It never grants on its own.
 */
export interface GenerationStampedHint<T> {
  value: T;
  snapshot: AuthoritySnapshot;
}

export function validateCachedHint<T>(
  hint: GenerationStampedHint<T> | null | undefined,
  committed: AuthoritySnapshot,
): T | null {
  if (!hint) return null;
  return isSnapshotCurrent(hint.snapshot, committed) ? hint.value : null;
}

/** Wire/persisted form for queued intent: "<tenantGeneration>.<principalGeneration>". */
export function encodeGenerationStamp(snapshot: AuthoritySnapshot): string {
  return `${snapshot.tenantGeneration.toString()}.${snapshot.principalGeneration.toString()}`;
}

/** Parse a persisted stamp; anything malformed yields null and the caller denies. */
export function decodeGenerationStamp(
  stamp: string | null | undefined,
  tenantId: string,
  principalId: string,
): AuthoritySnapshot | null {
  if (typeof stamp !== 'string') return null;
  const match = /^(\d{1,19})\.(\d{1,19})$/.exec(stamp);
  if (!match) return null;
  return {
    tenantId,
    principalId,
    tenantGeneration: BigInt(match[1]),
    principalGeneration: BigInt(match[2]),
  };
}

/** Indexed read of the (at most two) committed rows for this principal. */
export async function readGenerationRows(
  client: Pick<Prisma.TransactionClient, 'authority_generations'>,
  tenantId: string,
  principalId: string,
): Promise<AuthorityGenerationRow[]> {
  return client.authority_generations.findMany({
    where: {
      tenant_id: tenantId,
      OR: [
        { subject_kind: 'tenant', subject_id: tenantId },
        { subject_kind: 'principal', subject_id: principalId },
      ],
    },
    select: { subject_kind: true, subject_id: true, generation: true },
    take: 2,
  });
}

/**
 * Atomic monotonic bump inside the caller's transaction. INSERT .. ON CONFLICT
 * serializes concurrent bumps on the unique key, so two revocations committed
 * on two instances yield two distinct, increasing generations.
 */
export async function bumpGenerationRow(
  tx: Prisma.TransactionClient,
  tenantId: string,
  kind: AuthoritySubjectKind,
  subjectId: string,
  reason: AuthorityRevocationReason,
): Promise<bigint> {
  const rows = await tx.$queryRaw<Array<{ generation: bigint }>>(Prisma.sql`
    INSERT INTO public.authority_generations
      (tenant_id, subject_kind, subject_id, generation, last_reason, updated_at)
    VALUES (${tenantId}::uuid, ${kind}, ${subjectId}::uuid, 1, ${reason}, now())
    ON CONFLICT (tenant_id, subject_kind, subject_id)
    DO UPDATE SET generation = public.authority_generations.generation + 1,
                  last_reason = EXCLUDED.last_reason,
                  updated_at = now()
    RETURNING generation
  `);
  const generation = rows[0]?.generation;
  if (generation === undefined || generation === null) {
    // No row back means the bump did not happen; the caller's transaction
    // must not commit a revocation that other instances cannot see.
    throw new Error('authority generation bump returned no row');
  }
  return BigInt(generation);
}

/**
 * Metric counters (no tenant, school or principal labels). Emitted as
 * structured log lines until a metrics backend is wired (wiring.md).
 */
export type AuthorityMetric =
  | 'authority_generation_bump_total'
  | 'revocation_denied_total'
  | 'revocation_stale_generation_admitted_total';

const metricLogger = new Logger('AuthorityGenerationMetrics');

export function countAuthorityMetric(
  metric: AuthorityMetric,
  reasonClass?: string,
): void {
  metricLogger.log(
    JSON.stringify({
      metric,
      value: 1,
      ...(reasonClass ? { reason_class: reasonClass } : {}),
    }),
  );
}

/**
 * Per-instance fence over the committed generation (FR-003, failure table:
 * "instance with stale cache -> generation mismatch -> next request denied ->
 * cache refresh; no stale allow").
 *
 * Every instance keeps the last committed snapshot it admitted work against
 * for each principal. When the committed generation read at a protected
 * boundary differs from that record, a revocation committed elsewhere since
 * this instance last decided: the request is denied (the client retries
 * against fresh authority), the record is refreshed and the tenant's
 * instance-local caches are dropped through `onTenantAdvance`. There is no
 * TTL: the check happens on every protected request, so a warm instance never
 * admits work against an older generation.
 *
 * Bounded: past `capacity` principals the oldest record is evicted. An evicted
 * or never-seen principal is recorded without a denial; its caches are dropped
 * anyway, so a missing record can never keep a stale positive cache alive.
 */
export class AuthorityInstanceFence {
  private readonly seen = new Map<string, string>();
  private readonly tenantSeen = new Map<string, bigint>();

  constructor(
    private readonly onTenantAdvance: (
      tenantId: string,
    ) => Promise<void> | void = () => undefined,
    private readonly capacity = 10_000,
  ) {}

  /** True when the committed snapshot is the one this instance last admitted against. */
  async observe(
    committed: AuthoritySnapshot,
  ): Promise<'current' | 'first_seen' | 'advanced'> {
    const key = `${committed.tenantId}:${committed.principalId}`;
    const stamp = encodeGenerationStamp(committed);
    const previous = this.seen.get(key);
    const tenantPrevious = this.tenantSeen.get(committed.tenantId);
    if (tenantPrevious !== committed.tenantGeneration) {
      await this.dropTenantCaches(committed.tenantId);
      this.remember(
        this.tenantSeen,
        committed.tenantId,
        committed.tenantGeneration,
      );
    }
    this.remember(this.seen, key, stamp);
    if (previous === undefined) return 'first_seen';
    return previous === stamp ? 'current' : 'advanced';
  }

  private async dropTenantCaches(tenantId: string): Promise<void> {
    try {
      await this.onTenantAdvance(tenantId);
    } catch {
      // Cache invalidation is best-effort; the boundary decision never depends
      // on a cache, only on the committed generation read above.
    }
  }

  private remember<V>(map: Map<string, V>, key: string, value: V): void {
    map.delete(key);
    map.set(key, value);
    if (map.size > this.capacity) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
  }
}
