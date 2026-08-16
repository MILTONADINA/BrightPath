import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface OwnerContext {
  organization_id: string | null;
  organization_name: string | null;
  tenant_id: string | null;
  school_id: string | null;
}

/**
 * Resolves the owner context for the current user. The organization is looked up
 * via the `org_users` link first, falling back to `profiles.organization_id` /
 * `profiles.tenant_id` when that link is absent (e.g. the demo admin, or owners
 * provisioned only through their profile). Returns a well-formed default
 * envelope instead of throwing 404 so the portal renders gracefully for owners
 * who have no organization row yet.
 */
@Injectable()
export class OwnerContextService {
  constructor(private readonly prisma: PrismaService) {}

  async getOwnerContext(
    userId: string,
    jwtTenantId?: string,
  ): Promise<OwnerContext> {
    const empty: OwnerContext = {
      organization_id: null,
      organization_name: null,
      tenant_id: null,
      school_id: null,
    };
    if (!userId) return empty;

    const profile = await this.prisma.profiles.findFirst({
      where: {
        id: userId,
        ...(jwtTenantId ? { tenant_id: jwtTenantId } : {}),
      },
      select: { organization_id: true, tenant_id: true },
    });
    const tenantId = jwtTenantId || profile?.tenant_id || '';
    if (!profile || !tenantId) return empty;

    const orgUsers = await this.prisma.org_users.findMany({
      where: { user_id: userId, status: 'active' },
      select: { organization_id: true },
      take: 101,
    });
    const candidateIds = Array.from(
      new Set([
        ...(profile.organization_id ? [profile.organization_id] : []),
        ...orgUsers.map((row) => row.organization_id),
      ]),
    );
    if (candidateIds.length === 0) return { ...empty, tenant_id: tenantId };

    const organizations = await this.prisma.organizations.findMany({
      where: { id: { in: candidateIds }, tenant_id: tenantId },
      select: { id: true, name: true, tenant_id: true },
      take: 2,
    });
    const profileOrganization = organizations.find(
      (row) => row.id === profile.organization_id,
    );
    if (!profileOrganization && organizations.length > 1) {
      throw new ConflictException('Owner organization context is ambiguous');
    }
    const organization = profileOrganization ?? organizations[0];
    if (!organization) return { ...empty, tenant_id: tenantId };

    const school = await this.prisma.schools.findFirst({
      where: { organization_id: organization.id, tenant_id: tenantId },
      select: { id: true },
    });

    return {
      organization_id: organization.id,
      organization_name: organization.name,
      tenant_id: tenantId,
      school_id: school?.id ?? null,
    };
  }
}
