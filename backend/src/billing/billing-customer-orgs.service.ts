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

  async create(userId: string, dto: CreateCustomerOrganizationDto) {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }

    return this.prisma.owner_customer_organizations.create({
      data: {
        tenant_id: u.tenant_id,
        name: dto.name,
        billing_contact_email: dto.billing_contact_email ?? null,
        billing_contact_phone: dto.billing_contact_phone ?? null,
        currency: dto.currency ?? 'KES',
        is_active: dto.is_active ?? true,
      },
    });
  }
}
