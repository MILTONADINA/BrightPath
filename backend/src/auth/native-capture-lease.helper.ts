import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';

/** Client session generation id: 128 random bits, lower-case hex. */
export const NATIVE_SESSION_GENERATION_PATTERN = /^[0-9a-f]{32}$/;

type LeaseScope = { userId: string; tenantId: string | null };

/**
 * ADR-012 section 6 offline capture lease, issued at each successful bind and
 * scoped to principal, tenant, school and session generation. It grants
 * nothing on the server: every replayed intent is re-authorized at effect
 * time. It is not persisted; a renewal is another live bind.
 */
export type NativeCaptureLease = {
  leaseId: string;
  state: 'active' | 'unavailable';
  principalId: string;
  tenantId: string | null;
  schoolId: string | null;
  generation: string | null;
  issuedAt: string;
  expiresAt: string | null;
};

/**
 * The caller's own leaf school, read from their profile under the same
 * tenant predicate as the session (Prisma bypasses RLS). Never client input.
 */
export async function nativeLeaseSchool(
  tx: Prisma.TransactionClient,
  scope: LeaseScope,
): Promise<string | null> {
  const rows = await tx.$queryRaw<{ organization_id: string | null }[]>`
    SELECT organization_id FROM public.profiles
    WHERE id = ${scope.userId}::uuid
      AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid`;
  return rows[0]?.organization_id ?? null;
}

/**
 * Issues the lease. The length is the approved profile's measured value
 * (ADR-012 O3), never a code constant: with no approved length, or any
 * unknown scope dimension or generation, the lease is `unavailable` and the
 * device refuses capture (deny by default).
 */
export function issueNativeCaptureLease(input: {
  scope: LeaseScope;
  schoolId: string | null;
  generation: string | undefined;
  leaseMs: number;
  now: Date;
}): NativeCaptureLease {
  const { scope, schoolId, leaseMs, now } = input;
  const generation =
    input.generation && NATIVE_SESSION_GENERATION_PATTERN.test(input.generation)
      ? input.generation
      : null;
  const active =
    Number.isSafeInteger(leaseMs) &&
    leaseMs > 0 &&
    scope.tenantId !== null &&
    schoolId !== null &&
    generation !== null;
  return {
    leaseId: randomUUID(),
    state: active ? 'active' : 'unavailable',
    principalId: scope.userId,
    tenantId: scope.tenantId,
    schoolId,
    generation,
    issuedAt: now.toISOString(),
    expiresAt: active ? new Date(now.getTime() + leaseMs).toISOString() : null,
  };
}
