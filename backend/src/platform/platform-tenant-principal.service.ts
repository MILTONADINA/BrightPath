import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolves a tenant's principal user for platform-admin impersonation.
 * Extracted from PlatformTenantsService to keep that file under its line cap.
 */
@Injectable()
export class PlatformTenantPrincipalService {
  constructor(private prisma: PrismaService) {}

  async getTenantPrincipalUser(
    tenantId: string,
  ): Promise<{ id: string; full_name: string } | null> {
    const roles = await this.prisma.user_roles.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: null,
        role: { in: ['principal', 'tvet_principal'] },
      },
      select: { user_id: true },
      distinct: ['user_id'],
      orderBy: { user_id: 'asc' },
      take: 2,
    });
    // A school-scoped or non-unique principal is not "the tenant principal".
    // Return unavailable instead of choosing an arbitrary impersonation target.
    if (roles.length !== 1) return null;
    const profile = await this.prisma.profiles.findFirst({
      where: { id: roles[0].user_id, tenant_id: tenantId },
      select: { id: true, full_name: true },
    });
    return profile
      ? { id: profile.id, full_name: profile.full_name ?? '' }
      : null;
  }
}
