import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Tables whose REST DELETE enforces tenant scope only, with no per-record owner. */
type TenantScopedTable = 'students' | 'classes' | 'clinic_visits';

/**
 * Confirm a row exists inside the caller's tenant, or 404.
 *
 * Deliberately does NOT cover attendance_records any more. That table used to
 * fall through here on the premise that "the online DELETE enforces no
 * per-record ownership" — which was false: removeRecord() calls
 * assertAttendanceRecordMutable, ending in assertCanMarkClass. The result was
 * that any teacher could hard-delete another class's register over /sync,
 * cascading attendance_entries away with it, on ids trivially enumerable from
 * GET /attendance/records. The sync DELETE now calls the same gate the REST
 * DELETE does; see sync-delete-authz.service.ts.
 *
 * Prisma runs as service_role and bypasses RLS, so the tenant_id in this WHERE
 * is the only scoping there is.
 */
export async function assertRowInTenant(
  prisma: PrismaService,
  table: TenantScopedTable,
  id: string,
  tenantId: string,
): Promise<void> {
  const where = { id, tenant_id: tenantId };
  const select = { id: true };
  const found =
    table === 'students'
      ? await prisma.students.findFirst({ where, select })
      : table === 'classes'
        ? await prisma.classes.findFirst({ where, select })
        : await prisma.clinic_visits.findFirst({
            // An erasure-restricted visit is withheld like an absent one.
            where: { ...where, restricted_at: null },
            select,
          });

  if (!found) throw new NotFoundException('Record not found');
}
