import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { assertTenantSeatAvailable } from '../entitlements/tenant-seat-quota.helper';
import {
  commitSeatUnit,
  holdSeatUnit,
  releaseSeatUnit,
} from '../entitlements/seat-reservation.helper';

/**
 * feature-36 FR-002: the staff invite is an external effect whose outcome can
 * be ambiguous. The seat unit is held, in its own committed transaction, BEFORE
 * the invite is sent, so the cap is fenced across the external call. The cap is
 * checked in that same transaction, so an over-quota request sends no invite.
 * The hold keys on the provisioning saga id, so a retry reuses the same unit.
 */
export async function holdStaffSeatUnit(
  prisma: PrismaService,
  tenantId: string,
  intentId: string,
): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const hold = await holdSeatUnit(
      tx,
      tenantId,
      QuotaCounterKey.MAX_STAFF,
      intentId,
    );
    await assertTenantSeatAvailable(
      tx,
      tenantId,
      QuotaCounterKey.MAX_STAFF,
      hold.id,
    );
    return hold.id;
  });
}

/** Bind the held unit to the staff row it created, in the create transaction. */
export async function commitStaffSeatHold(
  tx: Prisma.TransactionClient,
  tenantId: string,
  holdId: string,
  staffId: string,
): Promise<void> {
  await commitSeatUnit(tx, tenantId, holdId, staffId);
}

/**
 * Release the unit only after the auth user rollback is confirmed: the effect
 * did not take place. A pending or unconfirmed rollback keeps the unit HELD.
 */
export async function releaseStaffSeatHold(
  prisma: PrismaService,
  tenantId: string,
  holdId: string,
): Promise<void> {
  await prisma.$transaction((tx) =>
    releaseSeatUnit(tx, tenantId, holdId, 'ROLLED_BACK'),
  );
}
