import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCustomerOrganizationDto,
  UpdateCustomerOrganizationDto,
} from './dto/customer-organization.dto';

/**
 * Owner-managed customer organizations with billing fields (distinct from the
 * school-grouping `organizations` table). tenant_id is the owner tenant from
 * the JWT — never the body.
 */
@Injectable()
export class BillingCustomerOrgsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantOf(
    userId: string,
    trustedTenantId?: string,
  ): Promise<string> {
    if (trustedTenantId !== undefined) {
      if (!trustedTenantId) {
        throw new ForbiddenException('User not associated with a tenant');
      }
      return trustedTenantId;
    }
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return u.tenant_id;
  }

  async list(userId: string, trustedTenantId?: string) {
    // The list MUST read the same table create writes to
    // (owner_customer_organizations), or freshly created orgs never appear.
    const tenantId = await this.tenantOf(userId, trustedTenantId);
    return this.prisma.owner_customer_organizations.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async create(
    userId: string,
    dto: CreateCustomerOrganizationDto,
    trustedTenantId?: string,
  ) {
    const tenantId = await this.tenantOf(userId, trustedTenantId);

    return this.prisma.owner_customer_organizations.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        billing_contact_email: dto.billing_contact_email ?? null,
        billing_contact_phone: dto.billing_contact_phone ?? null,
        currency: dto.currency ?? 'KES',
        is_active: dto.is_active ?? true,
      },
    });
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateCustomerOrganizationDto,
    trustedTenantId?: string,
  ) {
    const tenantId = await this.tenantOf(userId, trustedTenantId);
    // Assert the org belongs to the caller's tenant before mutating — never
    // trust the route id alone (cross-tenant IDOR guard).
    const existing = await this.prisma.owner_customer_organizations.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Organization not found');
    }

    return this.prisma.owner_customer_organizations.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.billing_contact_email !== undefined
          ? { billing_contact_email: dto.billing_contact_email ?? null }
          : {}),
        ...(dto.billing_contact_phone !== undefined
          ? { billing_contact_phone: dto.billing_contact_phone ?? null }
          : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
        updated_at: new Date(),
      },
    });
  }
}
