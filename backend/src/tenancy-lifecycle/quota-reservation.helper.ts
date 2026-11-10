import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaCounterKey, type SeatQuotaKey } from '../entitlements/quota-counter-key';

/**
 * Lock the tenant cap row for the caller's transaction and return the seat
 * limit. NULL means no cap is configured (by design, reconciliation 10); 0
 * denies everything. A missing tenant is a 404, never a widened cap.
 */
export async function lockSeatLimit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
): Promise<number | null> {
  const rows = await tx.$queryRaw<
    Array<{ max_students: number | null; max_staff: number | null }>
  >(Prisma.sql`
    SELECT max_students, max_staff
    FROM public.tenants
    WHERE id = ${tenantId}::uuid
    FOR UPDATE
  `);
  const tenant = rows[0];
  if (!tenant) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }
  return key === QuotaCounterKey.MAX_STUDENTS ? tenant.max_students : tenant.max_staff;
}

/** Live seats plus every unit still held by a reservation awaiting outcome proof. */
export async function seatsInUse(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
): Promise<number> {
  const live =
    key === QuotaCounterKey.MAX_STUDENTS
      ? await tx.students.count({ where: { tenant_id: tenantId, deleted_at: null } })
      : await tx.staff.count({ where: { tenant_id: tenantId, deleted_at: null } });
  const held = await tx.quota_reservations.aggregate({
    where: { tenant_id: tenantId, counter_key: key, state: 'held' },
    _sum: { units: true },
  });
  return live + (held._sum.units ?? 0);
}

export type ReservationOutcome =
  | { kind: 'effected'; proof_ref: string }
  | { kind: 'not_effected'; proof_ref: string }
  | { kind: 'indeterminate' };

/** Next state for a held reservation; an ambiguous outcome keeps the hold. */
export function nextReservationState(
  outcome: ReservationOutcome,
): 'committed' | 'released' | null {
  if (outcome.kind === 'effected') return 'committed';
  if (outcome.kind === 'not_effected') return 'released';
  return null;
}
