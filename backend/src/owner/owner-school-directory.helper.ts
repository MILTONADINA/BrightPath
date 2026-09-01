import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
      deleted_at: null,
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
  // Prisma runs as service_role and relation joins do not inherit the staff
  // tenant predicate. Keep a malformed cross-tenant profile from crossing the
  // owner boundary, while preserving the public picker shape.
  return rows.map((row) => ({
    ...row,
    profiles:
      row.profiles?.tenant_id === tenantId
        ? (({ tenant_id: _tenantId, ...profile }) => profile)(row.profiles)
        : null,
  }));
}
