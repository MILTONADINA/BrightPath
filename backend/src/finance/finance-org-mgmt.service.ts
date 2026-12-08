import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BillingContactDto } from './dto/billing-contact.dto';
import { AssignInstitutionDto } from './dto/assign-institution.dto';
import { loadAllOrganizationTenantLinks } from './finance-org-links.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { financeForbidden } from './finance-refusal';

/**
 * Organization billing-contact + institution-grouping management. Billing
 * contact is tenant-scoped (the org must belong to the caller's tenant); the
 * cross-tenant grouping ops (available-tenants, remove-institution) are
 * PLATFORM_ADMIN-gated at the controller.
 */
@Injectable()
export class FinanceOrgMgmtService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Billing contact ({name,email,phone}) for an org in the caller's tenant. */
  async getBillingContact(
    userId: string,
    orgId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    if (!actorScope) {
      throw financeForbidden('Billing-contact school scope is required');
    }
    assertScopeCoversOrganization(actorScope, orgId, 'that school');
    const t = await this.tenant(userId);
    if (!t) return null;
    const org = await this.prisma.organizations.findFirst({
      where: { id: orgId, tenant_id: t },
      select: { name: true, email: true, phone: true, principal_name: true },
    });
    if (!org) return null;
    return {
      name: org.principal_name ?? org.name,
      email: org.email ?? '',
      phone: org.phone ?? undefined,
    };
  }

  /** Persist the billing contact (principal_name + email + phone). */
  async setBillingContact(
    userId: string,
    orgId: string,
    dto: BillingContactDto,
    actorScope?: ActorOrganizationScope,
  ) {
    if (!actorScope) {
      throw financeForbidden('Billing-contact school scope is required');
    }
    assertScopeCoversOrganization(actorScope, orgId, 'that school');
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const { count } = await this.prisma.organizations.updateMany({
      where: { id: orgId, tenant_id: t },
      data: {
        principal_name: dto.name,
        email: dto.email,
        phone: dto.phone ?? null,
        updated_at: new Date(),
      },
    });
    if (count === 0) throw new NotFoundException('Organization not found');
    return { success: true };
  }

  /** Tenants not yet linked to the org (platform grouping). */
  async availableTenants(orgId: string) {
    const linked = await loadAllOrganizationTenantLinks(this.prisma, orgId);
    const excluded = linked.map((l) => l.tenant_id);
    const rows = await this.prisma.tenants.findMany({
      where: excluded.length ? { id: { notIn: excluded } } : {},
      select: { id: true, name: true },
      take: 1000,
      orderBy: { name: 'asc' },
    });
    return rows;
  }

  /**
   * Institutions currently linked to an org group, shaped as the portal's
   * OrganizationInstitution[] ({ id, organization_id, tenant_id, tenant_name,
   * assigned_at }). tenant name is looked up separately (no Prisma relation),
   * mirroring availableTenants.
   */
  async listInstitutions(orgId: string) {
    const links = await this.prisma.organization_institutions.findMany({
      where: { organization_id: orgId, is_active: true },
      take: 1000,
      orderBy: { joined_at: 'desc' },
    });
    const names = new Map(
      (
        await this.prisma.tenants.findMany({
          where: { id: { in: links.map((l) => l.tenant_id) } },
          select: { id: true, name: true },
          take: 1000,
        })
      ).map((t) => [t.id, t.name]),
    );
    return links.map((l) => ({
      id: l.id,
      organization_id: l.organization_id,
      tenant_id: l.tenant_id,
      tenant_name: names.get(l.tenant_id) ?? '',
      assigned_at: (l.joined_at ?? l.created_at ?? new Date()).toISOString(),
    }));
  }

  /**
   * Link a tenant (institution) to an org group. Idempotent: rejects a tenant
   * that is already linked so the caller gets a clear 409 rather than a silent
   * duplicate. The tenant must exist.
   */
  async addInstitution(orgId: string, dto: AssignInstitutionDto) {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: dto.tenantId },
      select: { id: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return withNaturalKeyLock(
      this.prisma,
      'organization-institution',
      [orgId, dto.tenantId],
      async (tx) => {
        const existing = await tx.organization_institutions.findFirst({
          where: { organization_id: orgId, tenant_id: dto.tenantId },
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException(
            'Tenant already linked to this organization',
          );
        }
        return tx.organization_institutions.create({
          data: {
            organization_id: orgId,
            tenant_id: dto.tenantId,
            institution_type: dto.institutionType ?? null,
          },
        });
      },
    );
  }

  /** Unlink a tenant (institution) from an org. */
  async removeInstitution(orgId: string, tenantId: string) {
    const { count } = await this.prisma.organization_institutions.deleteMany({
      where: { organization_id: orgId, tenant_id: tenantId },
    });
    if (count === 0) throw new NotFoundException('Institution link not found');
    return { success: true };
  }
}
