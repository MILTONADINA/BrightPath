import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 30 FR-073: `head_of_department_id` must also be a staff member of
 * the department's own school (`headSchool`); a sibling-school staff id answers
 * 404 before anything is written.
 *
 * R15-02: validate the client-supplied FKs on a department write
 * (`head_of_department_id` → staff, `school_id`/`organization_id` →
 * organizations) belong to the caller's tenant BEFORE the row is written.
 *
 * Neither column has a declared Prisma relation (both are bare `@db.Uuid`), so
 * there is NO DB-level FK enforcement, and Prisma runs with the DB role that
 * BYPASSES RLS. Without this guard an ADMIN/PRINCIPAL could point
 * `head_of_department_id` at another tenant's staff member or `school_id` at any
 * organization UUID, producing a dangling / cross-tenant FK that surfaces in the
 * tenant-scoped department reads. A null/undefined value clears the field and is
 * allowed.
 *
 * Lives in its own file so DepartmentsService stays under the backend god-file
 * limit, mirroring university-fk-guards.
 */
export async function assertDepartmentFksInTenant(
  prisma: PrismaService,
  tenantId: string,
  fks: { head_of_department_id?: string | null; school_id?: string | null },
  headSchool: string | null,
): Promise<void> {
  if (fks.head_of_department_id) {
    if (!headSchool)
      throw new NotFoundException('Head of department not found');
    const staff = await prisma.staff.findFirst({
      where: {
        id: fks.head_of_department_id,
        tenant_id: tenantId,
        organization_id: headSchool,
      },
      select: { id: true },
    });
    if (!staff) throw new NotFoundException('Head of department not found');
  }

  if (fks.school_id) {
    const org = await prisma.organizations.findFirst({
      where: { id: fks.school_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('School not found');
  }
}
