import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

/** FR-096: the only staff role a grant-admitted creator may name. */
const GRANT_STAFF_ROLES: readonly string[] = ['teacher'];

/**
 * Feature 30 FR-096: tenant and school of a create that a school grant
 * admitted. The school is exactly the one the grant was shown for, and no
 * user_roles label answers for the caller on this path.
 */
export async function resolveGrantStaffProvisioning(
  prisma: PrismaService,
  input: {
    tenantId: string | undefined;
    grantedSchool: string;
    dto: { organizationId?: string; role: string };
  },
): Promise<{ tenantId: string; organizationId: string }> {
  const { tenantId, grantedSchool, dto } = input;
  if (!tenantId || dto.organizationId !== grantedSchool) {
    throw new NotFoundException('Organization not found in tenant');
  }
  const organization = await prisma.organizations.findFirst({
    where: { id: grantedSchool, tenant_id: tenantId },
    select: { id: true },
  });
  if (!organization) {
    throw new NotFoundException('Organization not found in tenant');
  }
  if (!GRANT_STAFF_ROLES.includes(dto.role)) {
    throw new ForbiddenException('This staff role cannot be named');
  }
  return { tenantId, organizationId: organization.id };
}
