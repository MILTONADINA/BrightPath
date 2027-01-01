import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * Reject an attendance day that is in the future ON THE TENANT'S CALENDAR.
 *
 * R113-37: the only "not in the future" bound used to live in the
 * @IsReasonableDate DTO validator, which compares against UTC-today. That is
 * the WRONG calendar in both directions:
 *   - too strict for a UTC+ tenant between local midnight and UTC midnight,
 *     where the Flutter client's correct tenant-local today read as "future"
 *     and the marks were dropped rather than queued (see the validator's note);
 *   - and once that bound is widened to +1 UTC day so the client can be
 *     believed, genuinely future days slip through unless something else
 *     enforces the real bound.
 *
 * A DTO validator has no DB access and so cannot know the tenant's IANA zone.
 * The write path does: resolve it the same way the rest of the backend does
 * (organizations/tenants.timezone via resolveTenantLocalDate) and compare
 * calendar day to calendar day. Marking a roster absent for a session that has
 * not happened fans out guardian push + SMS, so this must run BEFORE any write
 * or notification.
 *
 * `date` is the UTC-midnight Date the controller builds from the DTO's
 * `YYYY-MM-DD`, so its ISO date part IS the submitted calendar day.
 */
export async function assertNotFutureTenantDay(
  prisma: Pick<PrismaService, 'tenants'>,
  tenantId: string,
  date: Date,
): Promise<void> {
  const submittedDay = date.toISOString().slice(0, 10);
  const tenantToday = await resolveTenantLocalDate(prisma, tenantId);
  // Lexicographic comparison is exact for zero-padded YYYY-MM-DD.
  if (submittedDay > tenantToday) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_DATE_INVALID,
      'Attendance cannot be marked for a future date',
      { date: submittedDay, tenantToday },
    );
  }
}
