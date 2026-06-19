import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignPrefectDutyDto } from '../dto/institution.dto';

/**
 * R79 cross-tenant FK guard for prefect writes: prefect_id is client-supplied
 * and Prisma bypasses RLS, so confirm the prefect belongs to the caller's tenant
 * before stamping a roster/duty row (404 on miss — no existence oracle). Mirrors
 * counseling.helpers.assertStudentInTenant; without it assignPrefectDuty could
 * stamp a tenant-B prefect into a tenant-A roster, leaking B's data via the
 * eager prefect_board include on reads.
 */
export async function assertPrefectInTenant(
  prisma: PrismaService,
  tenantId: string,
  prefectId: string,
): Promise<void> {
  const prefect = await prisma.prefect_board.findFirst({
    where: { id: prefectId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!prefect) throw new NotFoundException('Prefect not found');
}

/**
 * R85 idempotency: return any existing roster entry matching the (tenant,
 * prefect, duty date, duty type) natural key so a double-submit returns the
 * prior row instead of minting a duplicate. Kept out of the service to stay
 * under the 200-line service limit.
 */
export async function assignPrefectDutyIdempotent(
  prisma: PrismaService,
  tenantId: string,
  data: AssignPrefectDutyDto,
) {
  const dutyDate = new Date(data.duty_date);
  const dupe = await prisma.prefect_duty_roster.findFirst({
    where: {
      tenant_id: tenantId,
      prefect_id: data.prefect_id,
      duty_date: dutyDate,
      duty_type: data.duty,
    },
  });
  if (dupe) return dupe;

  return prisma.prefect_duty_roster.create({
    data: {
      tenant_id: tenantId,
      prefect_id: data.prefect_id,
      duty_date: dutyDate,
      duty_type: data.duty,
      time_slot: data.shift ?? null,
      location: data.notes ?? null,
    },
  });
}
