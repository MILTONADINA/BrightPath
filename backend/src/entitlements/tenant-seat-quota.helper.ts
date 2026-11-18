import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaCounterKey, type SeatQuotaKey } from './quota-counter-key';

interface TenantSeatLimits {
  max_students: number | null;
  max_staff: number | null;
}

/**
 * The typed denial a canonical creation sink returns when no seat is left.
 * Student and staff sinks keep their existing codes (QUOTA.STUDENTS_LIMIT /
 * QUOTA.STAFF_LIMIT, both 403) so clients see no contract change when the
 * sinks move onto quota reservations (feature 36 FR-002).
 */
export function seatLimitDenial(key: SeatQuotaKey) {
  const students = key === QuotaCounterKey.MAX_STUDENTS;
  return ({ limit, inUse }: { limit: number; inUse: number }) =>
    new DomainException(
      students ? ErrorCode.QUOTA_STUDENTS_LIMIT : ErrorCode.QUOTA_STAFF_LIMIT,
      students ? 'Student limit reached' : 'Staff limit reached',
      { counterKey: key, limit, current: inUse },
    );
}

/**
 * Lock the tenant cap, recount active rows plus every seat still held by a
 * quota reservation awaiting outcome proof, and fence the following create in
 * the caller's transaction.
 *
 * The canonical student and staff creation sinks no longer call this: they
 * hold and commit a quota reservation (tenancy-lifecycle QuotaReservationService,
 * FR-002). It stays for any non-canonical caller and counts held reservations
 * so that such a caller can never consume a seat an ambiguous external effect
 * is still holding.
 */
export async function assertTenantSeatAvailable(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
): Promise<void> {
  const limits = await tx.$queryRaw<TenantSeatLimits[]>(Prisma.sql`
    SELECT max_students, max_staff
    FROM public.tenants
    WHERE id = ${tenantId}::uuid
    FOR UPDATE
  `);
  const tenant = limits[0];
  if (!tenant) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }

  const students = key === QuotaCounterKey.MAX_STUDENTS;
  const limit = students ? tenant.max_students : tenant.max_staff;
  if (limit === null) return;
  const live = students
    ? await tx.students.count({
        where: { tenant_id: tenantId, deleted_at: null },
      })
    : await tx.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      });
  const held = await tx.quota_reservations.aggregate({
    where: { tenant_id: tenantId, counter_key: key, state: 'held' },
    _sum: { units: true },
  });
  const inUse = live + (held._sum.units ?? 0);
  if (inUse < limit) return;

  throw seatLimitDenial(key)({ limit, inUse });
}
