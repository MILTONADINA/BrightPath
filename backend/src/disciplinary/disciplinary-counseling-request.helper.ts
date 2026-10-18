import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toValidDate } from '../common/date-query.helper';

/**
 * Request-shaping helpers for DisciplinaryCounselingController. Extracted to
 * keep that file under the 150-line controller cap; the route decorators,
 * @Roles and DTOs stay in the controller (they are its contract).
 */

/**
 * counselor_id is an FK to staff.id (nullable), NOT the auth-user id. Resolve
 * the caller's staff row from their JWT sub; stamping sub directly violated
 * the FK and 409'd every create. Falls back to null when the caller has no
 * staff row (e.g. platform admin).
 */
export async function resolveCounselorStaffId(
  prisma: PrismaService,
  tenantId: string,
  userSub: string,
): Promise<string | null> {
  const staff = await prisma.staff.findFirst({
    where: {
      user_id: userSub,
      tenant_id: tenantId,
      deleted_at: null,
    },
    select: { id: true },
  });
  return staff?.id ?? null;
}

/**
 * Validate + normalise the disciplinary-stats date range. A half-open range
 * (only one bound supplied) is rejected with a 400 rather than being silently
 * widened to "all time", which made the returned stats look like the caller's
 * requested window.
 */
export function resolveStatsDateRange(
  fromDate?: string,
  toDate?: string,
): { from: Date; to: Date } | undefined {
  const from = toValidDate(fromDate, 'fromDate');
  const to = toValidDate(toDate, 'toDate');
  if ((from && !to) || (!from && to)) {
    throw new BadRequestException(
      'fromDate and toDate must be provided together',
    );
  }
  return from && to ? { from, to } : undefined;
}
