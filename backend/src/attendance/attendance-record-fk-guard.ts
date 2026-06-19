import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R33-01: POST /attendance/records (createRecord) writes a client-supplied
 * class_id but stamps the caller's tenant_id. The DB role bypasses RLS, so a
 * cross-tenant class_id satisfies the FK and the row commits stamped tenant=A
 * while pointing at tenant B's class — leaked back via include:{classes} on the
 * subsequent reads. Validate the class is in the caller's tenant before the
 * write, mirroring the sibling guards (assertEntryRefsInTenant /
 * validateStudentEnrollments). The classes table has no deleted_at column.
 */
export async function assertClassInTenant(
  prisma: PrismaService,
  tenantId: string,
  classId: string,
): Promise<void> {
  const klass = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!klass) throw new NotFoundException('Class not found');
}
