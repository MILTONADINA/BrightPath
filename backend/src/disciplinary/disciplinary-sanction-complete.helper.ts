import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * Complete a disciplinary sanction. Extracted from DisciplinaryHearingsService
 * to keep that file under the 200-line service cap.
 *
 * R46 state-machine guard: `completed` is a terminal status. A bare
 * `update(where: { id })` after an existence check re-stamps the row regardless
 * of its current status, so two concurrent completers (or a re-run) could each
 * overwrite an already-terminal record's end_date/notes. This does an atomic,
 * status-scoped compare-and-set: `updateMany` filtered to a non-terminal status
 * returns `count === 0` when the sanction is already completed, mapped to 409.
 * On success it re-reads and returns the mutated row (same single-object shape
 * the bare update returned).
 */
export async function completeSanction(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  notes?: string,
) {
  const sanction = await prisma.disciplinary_sanctions.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!sanction) throw new NotFoundException('Sanction not found');
  // end_date is @db.Date: write the tenant-local calendar day (UTC-midnight),
  // else `new Date()` truncates to the UTC day and an east-of-UTC tenant near
  // local midnight records the wrong date.
  const endDate = new Date(await resolveTenantLocalDate(prisma, tenantId));
  const { count } = await prisma.disciplinary_sanctions.updateMany({
    where: { id, tenant_id: tenantId, status: { not: 'completed' } },
    data: { status: 'completed', end_date: endDate, notes },
  });
  if (count === 0) throw new ConflictException('Sanction already completed');
  return prisma.disciplinary_sanctions.findFirst({
    where: { id, tenant_id: tenantId },
  });
}
