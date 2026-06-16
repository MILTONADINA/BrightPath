import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OwnerNetworkService {
  constructor(private readonly prisma: PrismaService) {}

  async getNetworkStats(tenantId: string) {
    const [schools, students, staff] = await Promise.all([
      this.prisma.schools.count({ where: { tenant_id: tenantId } }),
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      this.prisma.staff.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          employment_status: 'permanent',
        },
      }),
    ]);
    return {
      totalSchools: schools,
      totalStudents: students,
      totalStaff: staff,
    };
  }

  async getNetworkSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findFirst({
      where: { tenant_id: tenantId, status: 'active' },
      include: { plan_catalog: { select: { name: true, display_name: true } } },
    });
  }

  async getInstitutions(tenantId: string) {
    const orgs = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      select: { id: true },
      take: 100,
    });
    const orgIds = orgs.map((o) => o.id);
    return this.prisma.tenants.findMany({
      where: {
        id: { not: tenantId },
        organizations: { some: { id: { in: orgIds } } },
      },
      include: { schools: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createInstitution(
    data: {
      name: string;
      slug?: string;
      admin_email: string;
      admin_name: string;
      plan_id?: string;
    },
    _parentTenantId: string,
  ) {
    return this.prisma.tenants.create({
      data: {
        name: data.name,
        slug: data.slug ?? data.name.toLowerCase().replace(/\s+/g, '-'),
        type: 'k12',
        country_code: 'KE',
        status: 'active',
      },
    });
  }
}
