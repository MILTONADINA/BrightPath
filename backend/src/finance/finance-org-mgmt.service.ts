import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BillingContactDto } from './dto/billing-contact.dto';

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
  async getBillingContact(userId: string, orgId: string) {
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
  ) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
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
    const linked = await this.prisma.organization_institutions.findMany({
      where: { organization_id: orgId },
      select: { tenant_id: true },
      take: 5000,
    });
    const excluded = linked.map((l) => l.tenant_id);
    const rows = await this.prisma.tenants.findMany({
      where: excluded.length ? { id: { notIn: excluded } } : {},
      select: { id: true, name: true },
      take: 1000,
      orderBy: { name: 'asc' },
    });
    return rows;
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
