import { Prisma } from '@prisma/client';
import type { TertiaryAttendanceCapability } from '../common/capabilities/tertiary-attendance-decisions.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requireTertiaryCapability,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';

type RecheckTx = Pick<
  Prisma.TransactionClient,
  '$queryRaw' | 'tertiary_attendance_capability_grants'
>;

/**
 * SL-GRANT: the check a dependent write repeats INSIDE its own transaction.
 * The grant row is share-locked first, so a concurrent revocation serialises,
 * and only then judged by the database clock. Grant rows are never deleted
 * (database guard), so the verdict can only withdraw what the scoped read found.
 */
export async function recheckTertiaryCapability(
  tx: RecheckTx,
  actor: TertiaryActor,
  capability: TertiaryAttendanceCapability,
): Promise<void> {
  await requireTertiaryCapability(tx, actor, capability, new Date());
  const scope = Prisma.sql`tenant_id = ${actor.tenantId}::uuid
    AND organization_id = ${actor.organizationId}::uuid
    AND user_id = ${actor.userId}::uuid AND capability = ${capability}`;
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM public.tertiary_attendance_capability_grants
    WHERE ${scope} FOR SHARE`);
  const verdict = await tx.$queryRaw<{ current: boolean }[]>(Prisma.sql`
    SELECT bool_or(revoked_at IS NULL
        AND (expires_at IS NULL OR expires_at > clock_timestamp())) AS current
    FROM public.tertiary_attendance_capability_grants
    WHERE ${scope}`);
  if (verdict[0]?.current === false) {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
      'This operation needs a separately granted capability; a role title is not enough',
      { capability },
    );
  }
}
