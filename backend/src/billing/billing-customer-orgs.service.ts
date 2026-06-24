import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerOrganizationDto } from './dto/customer-organization.dto';

/**
 * Owner-managed customer organizations with billing fields (distinct from the
 * school-grouping `organizations` table). tenant_id is the owner tenant from
 * the JWT — never the body.
 */
@Injectable()
export class BillingCustomerOrgsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantOf(userId: string): Promise<string> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return u.tenant_id;
  }

  async list(userId: string) {
    // The list MUST read the same table create writes to
    // (owner_customer_organizations), or freshly created orgs never appear.
    const tenantId = await this.tenantOf(userId);
    return this.prisma.owner_customer_organizations.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async create(userId: string, dto: CreateCustomerOrganizationDto) {
    const tenantId = await this.tenantOf(userId);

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
}
