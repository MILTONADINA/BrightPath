import { Injectable } from '@nestjs/common';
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

  async getOwnerContext(userId: string): Promise<OwnerContext> {
    const empty: OwnerContext = {
      organization_id: null,
      organization_name: null,
      tenant_id: null,
      school_id: null,
    };
    if (!userId) return empty;

    const orgUser = await this.prisma.org_users.findFirst({
      where: { user_id: userId },
      select: { organization_id: true },
    });

    let organizationId = orgUser?.organization_id ?? null;
    let profileTenantId: string | null = null;
    if (!organizationId) {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { organization_id: true, tenant_id: true },
      });
      organizationId = profile?.organization_id ?? null;
      profileTenantId = profile?.tenant_id ?? null;
    }

    if (!organizationId) {
      return { ...empty, tenant_id: profileTenantId };
    }

    const organization = await this.prisma.organizations.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, tenant_id: true },
    });
    if (!organization) {
      return { ...empty, tenant_id: profileTenantId };
    }

    const school = await this.prisma.schools.findFirst({
      where: { organization_id: organization.id },
      select: { id: true },
    });

    return {
      organization_id: organization.id,
      organization_name: organization.name,
      tenant_id: organization.tenant_id,
      school_id: school?.id ?? null,
    };
  }
}
