import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
 * provisioned only through their profile). The tenant comes from the JWT or,
 * failing that, the profile; if neither has one the call is refused (403).
 * Returns a well-formed default envelope instead of throwing 404 so the portal
 * renders gracefully for owners who have no organization row yet.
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
    if (!userId)
      throw new UnauthorizedException('Authenticated actor required');

    const profile = await this.prisma.profiles.findFirst({
      where: {
        id: userId,
        ...(jwtTenantId ? { tenant_id: jwtTenantId } : {}),
      },
      select: { organization_id: true, tenant_id: true },
    });
    const tenantId = jwtTenantId || profile?.tenant_id;
    // A tenant from neither the JWT nor the profile is refused, never
    // answered with an empty envelope (INV-TENANCY-012).
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    if (!profile) return empty;

    // INV-TRUTH-004: join and tenant-filter memberships before LIMIT 2. The old
    // take:101 intermediary IDs let foreign-tenant links hide a later valid org.
    const organizations = await this.prisma.$queryRaw<
      Array<{ id: string; name: string; tenant_id: string }>
    >(Prisma.sql`
      SELECT o.id, o.name, o.tenant_id
      FROM organizations o
      WHERE o.tenant_id = ${tenantId}::uuid
        AND (
          o.id = ${profile.organization_id}::uuid
          OR EXISTS (
            SELECT 1
            FROM org_users ou
            WHERE ou.user_id = ${userId}::uuid
              AND ou.organization_id = o.id
              AND ou.status = 'active'
          )
        )
      ORDER BY CASE WHEN o.id = ${profile.organization_id}::uuid THEN 0 ELSE 1 END,
               o.id
      LIMIT 2
    `);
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
