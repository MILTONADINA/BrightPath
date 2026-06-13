import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R14-02 (sibling): assert a client-supplied dean_id (a staff FK on faculties)
 * belongs to the caller's tenant. dean_id targets the global staff table, which
 * Prisma reads with the DB role that bypasses RLS, so an unvalidated value
 * pointed at a foreign tenant's staff would leak that staff member's first/last
 * name via the eager staff.users join in getFaculties/getFacultyById. A
 * null/undefined dean is allowed (no dean / clears the dean).
 *
 * Shared by UniversityFacultyCreateService (createFaculty) and
 * UniversityFacultyService (updateFaculty) so the guard lives in one place and
 * neither service grows past the backend god-file limit.
 */
export async function assertDeanInTenant(
  prisma: PrismaService,
  tenantId: string,
  deanId?: string | null,
): Promise<void> {
  if (!deanId) return;
  const dean = await prisma.staff.findFirst({
    where: { id: deanId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!dean) throw new NotFoundException('Dean not found');
}
