import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformTenantsService {
  constructor(private prisma: PrismaService) {}

  async getTenants() {
    return this.prisma.tenants.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        domain: true,
        status: true,
        subscription_tier: true,
        created_at: true,
        features: true,
        settings: true,
      },
      take: 100,
    });
  }

  async getTenantById(id: string) {
    return this.prisma.tenants.findUnique({
      where: { id },
    });
  }

  async updateTenant(id: string, data: Record<string, unknown>) {
    return this.prisma.tenants.update({
      where: { id },
      data,
    });
  }

  async getTenantAnalytics(tenantId: string) {
    const [studentCount, staffCount, classCount] = await Promise.all([
      this.prisma.students.count({ where: { tenant_id: tenantId } }),
      this.prisma.staff.count({ where: { tenant_id: tenantId } }),
      this.prisma.class_sections.count({ where: { tenant_id: tenantId } }),
    ]);

    return {
      studentCount,
      staffCount,
      classCount,
    };
  }

  async getTenantSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      include: {
        plan_catalog: {
          select: {
            id: true,
            name: true,
            display_name: true,
            monthly_price_cents: true,
            features: true,
            is_active: true,
          },
        },
      },
    });
  }

  async upsertTenantSubscription(
    tenantId: string,
    data: {
      plan_id: string;
      status?: string;
    },
  ) {
    const existing = await this.getTenantSubscription(tenantId);

    if (existing) {
      return this.prisma.tenant_subscription.update({
        where: { tenant_id: tenantId },
        data: {
          plan_id: data.plan_id,
          status: data.status || 'active',
          updated_at: new Date(),
        },
      });
    }

    return this.prisma.tenant_subscription.create({
      data: {
        tenant_id: tenantId,
        plan_id: data.plan_id,
        status: data.status || 'active',
        current_period_start: new Date(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }
}
