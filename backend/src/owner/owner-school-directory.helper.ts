import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PRINCIPAL_ACTIVE_EMPLOYMENT } from './owner-principal-assign.helper';

export async function getAvailablePrincipals(
  prisma: PrismaService,
  organizationId: string,
  tenantId: string,
) {
  if (!tenantId) throw new ForbiddenException('Tenant context required');
  const rows = await prisma.staff.findMany({
    where: {
      organization_id: organizationId,
      tenant_id: tenantId,
      designation: { contains: 'principal', mode: 'insensitive' },
      employment_status: { in: [...PRINCIPAL_ACTIVE_EMPLOYMENT] },
      deleted_at: null,
      profiles: { is: { tenant_id: tenantId, archived_at: null } },
    },
    select: {
      id: true,
      user_id: true,
      staff_number: true,
      designation: true,
      profiles: { select: { full_name: true, email: true, tenant_id: true } },
    },
    take: 100,
  });
  // The assignment mutation accepts an auth user id, not a staff-row id. Keep
  // this boundary flat and identical to the portal contract so selecting a
  // rendered candidate cannot submit the wrong identifier.
  return rows.map((row) => ({
    id: row.user_id,
    full_name: row.profiles?.full_name ?? null,
    email: row.profiles?.email ?? null,
  }));
}
