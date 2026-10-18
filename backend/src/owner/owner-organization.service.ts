import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';

@Injectable()
export class OwnerOrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Update an organization's profile. Tenant scope is mandatory: the
   * service-role / BYPASSRLS Prisma path has no RLS backstop, so the row is
   * first verified to belong to the caller's tenant before the write. id /
   * tenant_id are never accepted from the body.
   */
  async updateOrganization(
    organizationId: string,
    tenantId: string,
    dto: UpdateOrganizationDto,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const org = await this.prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('Organization not found');

    return this.prisma.organizations.update({
      where: { id: organizationId, tenant_id: tenantId },
      data: {
        name: dto.name,
        code: dto.code,
        address: dto.address,
        city: dto.city,
        postal_code: dto.postal_code,
        phone: dto.phone,
        email: dto.email,
        website: dto.website,
        principal_name: dto.principal_name,
        established_year: dto.established_year,
        updated_at: new Date(),
      },
    });
  }
}
