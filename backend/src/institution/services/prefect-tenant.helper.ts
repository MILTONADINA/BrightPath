import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignPrefectDutyDto } from '../dto/institution.dto';
import { createOrReturnByClientId } from './client-idempotency.helper';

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
 * The client UUID is the replay identity. The primary key makes concurrent
 * retries atomic while distinct shifts remain legitimate independent duties.
 */
export async function assignPrefectDutyIdempotent(
  prisma: PrismaService,
  tenantId: string,
  data: AssignPrefectDutyDto,
) {
  const dutyDate = new Date(data.duty_date);
  return createOrReturnByClientId(
    () =>
      prisma.prefect_duty_roster.create({
        data: {
          id: data.id,
          tenant_id: tenantId,
          prefect_id: data.prefect_id,
          duty_date: dutyDate,
          duty_type: data.duty,
          time_slot: data.shift ?? null,
          notes: data.notes ?? null,
        },
      }),
    () =>
      prisma.prefect_duty_roster.findFirst({
        where: { id: data.id, tenant_id: tenantId },
      }),
  );
}
