import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { claimNotFound } from './claim-event.helper';
import type {
  TenancyLifecycleSlugClaimResponseDto,
  TenantSlugClaimState,
} from './dto/slug-claim.dto';

/**
 * Reservation window before an unconfirmed slug returns to the namespace.
 * Not a retention period (LB-08 does not govern it); the value is an open
 * question recorded in notes.md and is read from here only.
 */
export const SLUG_RESERVATION_TTL_MS = 15 * 60 * 1000;

/** Live states hold the namespace (partial unique index in the migration). */
export const LIVE_SLUG_STATES: readonly TenantSlugClaimState[] = [
  'reserved',
  'confirmed',
];

export interface TenantSlugClaimRow {
  id: string;
  tenant_id: string;
  slug: string;
  state: string;
  expires_at: Date | null;
  confirmed_at: Date | null;
  released_at: Date | null;
  version: number;
}

/**
 * Uniform conflict: a taken slug, a reserved word and a lost race answer the
 * same code and message with no details, so the response reveals nothing
 * about whether, or by whom, the slug is held.
 */
export function slugConflict(): DomainException {
  return new DomainException(
    ErrorCode.SLUG_CONFLICT,
    'This slug is not available',
  );
}

/** Transaction-scoped advisory lock on a stable key (second lock in a tx). */
export async function lockClaimKey(
  tx: Prisma.TransactionClient,
  namespace: string,
  identity: readonly unknown[],
): Promise<void> {
  const key = `${namespace}:${JSON.stringify(identity)}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

/**
 * Expiry reconciliation: an unconfirmed reservation past its window is moved
 * to `expired` (never deleted) so the namespace frees through the partial
 * unique index, and a replay of the original intent sees `expired`.
 */
export async function expireStaleSlugReservations(
  tx: Prisma.TransactionClient,
  slug: string,
  now: Date,
): Promise<void> {
  await tx.tenant_slug_claims.updateMany({
    where: { slug, state: 'reserved', expires_at: { lte: now } },
    data: { state: 'expired', version: { increment: 1 } },
  });
}

/** The caller's own claim, tenant-predicated; another tenant's id is "not found". */
export async function readOwnSlugClaim(
  tx: Prisma.TransactionClient,
  tenantId: string,
  claimId: string,
): Promise<TenantSlugClaimRow> {
  const row = await tx.tenant_slug_claims.findFirst({
    where: { id: claimId, tenant_id: tenantId },
  });
  if (!row) throw claimNotFound();
  return row;
}

export function projectSlugClaim(
  row: TenantSlugClaimRow,
): TenancyLifecycleSlugClaimResponseDto {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    slug: row.slug,
    state: row.state as TenantSlugClaimState,
    expires_at: row.expires_at,
    confirmed_at: row.confirmed_at,
    released_at: row.released_at,
    version: row.version,
  };
}

/**
 * Compare-and-set one slug transition. A concurrent loser (version moved)
 * returns false and the caller answers the recorded state with no new fact.
 */
export async function casSlugClaim(
  tx: Prisma.TransactionClient,
  current: TenantSlugClaimRow,
  data: Prisma.tenant_slug_claimsUpdateManyMutationInput,
): Promise<boolean> {
  const won = await tx.tenant_slug_claims.updateMany({
    where: {
      id: current.id,
      tenant_id: current.tenant_id,
      state: current.state,
      version: current.version,
    },
    data: { ...data, version: { increment: 1 } },
  });
  return won.count === 1;
}

/** FR-024a: a slug another school holds in tenants is taken, claim row or not. */
export async function assertSlugNotHeldElsewhere(
  tx: Prisma.TransactionClient,
  tenantId: string,
  slug: string,
): Promise<void> {
  const holder = await tx.tenants.findFirst({
    where: { slug },
    select: { id: true },
  });
  if (holder && holder.id !== tenantId) throw slugConflict();
}
