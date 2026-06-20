import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolve the caller's tenant (and default school) from req.user.sub — the
 * single server-side source of truth for staff-import tenant scoping. Never
 * trust a tenant id supplied in the request body (IDOR guard).
 */
export async function resolveStaffImportTenant(
  prisma: PrismaService,
  userId: string,
): Promise<{ tenantId: string; schoolId: string | null }> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true, school_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException('User does not have a tenant assigned');
  }
  return { tenantId: profile.tenant_id, schoolId: profile.school_id ?? null };
}
