import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-37-tenant-isolation.md FR-004.a (BM-154), PROVISIONAL.
 * onboarding_state is unique on (user_id, persona), so a row a user saved
 * before their tenant existed (NULL tenant_id) is theirs: a session with a
 * tenant reads it, and the first write gives it that tenant. No migration and
 * no backfill. Always used beside the caller's own user_id.
 */
export const ONBOARDING_STATE_CONFLICT =
  'Onboarding state conflicts with an existing record';

/** The tenant filter for the caller's own rows. Impersonation adopts nothing. */
export function ownTenantFilter(
  tenantId: string,
  impersonationSessionId: string | undefined,
): Pick<Prisma.onboarding_stateWhereInput, 'tenant_id' | 'OR'> {
  return impersonationSessionId
    ? { tenant_id: tenantId }
    : { OR: [{ tenant_id: tenantId }, { tenant_id: null }] };
}

/**
 * For a write that found no row within `ownTenantFilter`: a row the user still
 * holds for this persona is another tenant's (or, impersonated, has none).
 * Refuse with 409 and overwrite nothing.
 */
export async function assertNoUnreachableRow(
  prisma: PrismaService,
  userId: string,
  persona: string,
  tenantId: string,
): Promise<void> {
  const held = await prisma.onboarding_state.findFirst({
    where: {
      user_id: userId,
      persona,
      OR: [{ tenant_id: { not: tenantId } }, { tenant_id: null }],
    },
    select: { id: true },
  });
  if (held) throw new ConflictException(ONBOARDING_STATE_CONFLICT);
}
