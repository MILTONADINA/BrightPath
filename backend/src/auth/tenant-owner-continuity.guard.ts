import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type OwnerContinuityTx = Pick<
  Prisma.TransactionClient,
  '$executeRaw' | '$queryRaw'
>;

type OwnerState = {
  target_is_owner: boolean;
  owner_would_remain: boolean;
};

const OWNER_ROLES = new Set(['owner', 'school_owner']);
const OWNER_CONFLICT = 'Assign another owner before removing the final owner';

export function isCanonicalOwnerRole(role: string): boolean {
  return OWNER_ROLES.has(role.trim().toLowerCase());
}

async function lockTenant(tx: OwnerContinuityTx, tenantId: string) {
  await tx.$executeRaw(Prisma.sql`
    SELECT pg_advisory_xact_lock(
      hashtext('brightpath-owner-continuity'),
      hashtext(${tenantId})
    )
  `);
}

function assertOwnerState(state: OwnerState | undefined): void {
  if (!state) {
    throw new ConflictException('Unable to verify tenant owner continuity');
  }
  if (state.target_is_owner && !state.owner_would_remain) {
    throw new ConflictException(OWNER_CONFLICT);
  }
}

export async function assertOwnerRemainsAfterUserRemoval(
  tx: OwnerContinuityTx,
  tenantId: string,
  userId: string,
): Promise<void> {
  await lockTenant(tx, tenantId);
  const [state] = await tx.$queryRaw<OwnerState[]>(Prisma.sql`
    SELECT
      EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE tenant_id = ${tenantId}::uuid
          AND user_id = ${userId}::uuid
          AND lower(btrim(role)) IN ('owner', 'school_owner')
      ) AS target_is_owner,
      EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE tenant_id = ${tenantId}::uuid
          AND user_id <> ${userId}::uuid
          AND lower(btrim(role)) IN ('owner', 'school_owner')
      ) AS owner_would_remain
  `);
  assertOwnerState(state);
}

export async function assertOwnerRemainsAfterRoleRemoval(
  tx: OwnerContinuityTx,
  tenantId: string,
  roleContextId: string,
): Promise<void> {
  await lockTenant(tx, tenantId);
  const [state] = await tx.$queryRaw<OwnerState[]>(Prisma.sql`
    SELECT
      EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE tenant_id = ${tenantId}::uuid
          AND id = ${roleContextId}::uuid
          AND lower(btrim(role)) IN ('owner', 'school_owner')
      ) AS target_is_owner,
      EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE tenant_id = ${tenantId}::uuid
          AND id <> ${roleContextId}::uuid
          AND lower(btrim(role)) IN ('owner', 'school_owner')
      ) AS owner_would_remain
  `);
  assertOwnerState(state);
}
