import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaCounterKey, type SeatQuotaKey } from './quota-counter-key';
import { countHeldSeatUnits } from './seat-reservation.helper';

interface TenantSeatLimits {
  max_students: number | null;
  max_staff: number | null;
}

/**
 * Lock the tenant cap, recount active rows, and fence the following create in
 * the caller's transaction. Every student/staff creation sink uses this before
 * INSERT, so two last-seat requests cannot both commit.
 */
export async function assertTenantSeatAvailable(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
  ownReservationId?: string,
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
  // HELD reservations (feature-36 FR-002) keep an ambiguous effect's unit.
  // The caller's own hold is excluded: it is the unit being admitted.
  const current =
    (students
      ? await tx.students.count({
          where: { tenant_id: tenantId, deleted_at: null },
        })
      : await tx.staff.count({
          where: { tenant_id: tenantId, deleted_at: null },
        })) + (await countHeldSeatUnits(tx, tenantId, key, ownReservationId));
  if (current < limit) return;

  throw new DomainException(
    students ? ErrorCode.QUOTA_STUDENTS_LIMIT : ErrorCode.QUOTA_STAFF_LIMIT,
    students ? 'Student limit reached' : 'Staff limit reached',
    { counterKey: key, limit, current },
  );
}
