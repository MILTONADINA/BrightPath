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
    const role = await this.prisma.user_roles.findFirst({
      where: { tenant_id: tenantId, role: { contains: 'principal' } },
      select: { user_id: true },
    });
    if (!role) return null;
    const profile = await this.prisma.profiles.findFirst({
      where: { id: role.user_id, tenant_id: tenantId },
      select: { id: true, full_name: true },
    });
    return profile
      ? { id: profile.id, full_name: profile.full_name ?? '' }
      : null;
  }
}
