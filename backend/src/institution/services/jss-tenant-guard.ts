import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Server-authoritative tenant enforcement for JSS practical-score writes.
 *
 * recordScore upserts on the GLOBAL unique key (assessment_id, student_id)
 * (schema.prisma @@unique) and Prisma bypasses RLS. The caller's tenant is
 * used only on the create branch, so without verifying both referenced ids
 * belong to the caller's tenant a tenant-A caller who knows a tenant-B
 * (assessment_id, student_id) pair could overwrite that score via the update
 * branch. This resolves the caller's tenant, then confirms both ids are
 * in-tenant (404 on miss) before the write, and returns the resolved tenant.
 */
export async function resolveJssScoreTenant(
  prisma: PrismaService,
  userId: string,
  assessmentId: string,
  studentId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
  const tenantId = profile.tenant_id;

  const [assessment, student] = await Promise.all([
    prisma.jss_practical_assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { id: true },
    }),
    prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    }),
  ]);
  if (!assessment) throw new NotFoundException('Assessment not found');
  if (!student) throw new NotFoundException('Student not found');

  return tenantId;
}
