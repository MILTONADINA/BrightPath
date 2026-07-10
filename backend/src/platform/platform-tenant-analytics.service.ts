import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Platform-admin cross-tenant analytics. Powers the Tenant Analytics Comparison
 * and Institution-Level Manager pages, whose portal fetch functions previously
 * existed only as test mocks (the pages always rendered "Failed to load").
 *
 * All figures are computed from real rows with grouped aggregates (no N+1, no
 * fabricated demo data); a tenant with no rows reports honest zeros.
 */
@Injectable()
export class PlatformTenantAnalyticsService {
  constructor(private prisma: PrismaService) {}

  /**
   * One row per tenant: enrolment, staff, collected revenue, and an engagement
   * proxy (share of enrolled students currently active, 0..100).
   */
  async getTenantAnalyticsComparison() {
    const [tenants, studentGroups, activeGroups, staffGroups, revenueGroups] =
      await Promise.all([
        this.prisma.tenants.findMany({
          orderBy: { name: 'asc' },
          select: { id: true, name: true, type: true },
          take: 100,
        }),
        this.prisma.students.groupBy({
          by: ['tenant_id'],
          where: { deleted_at: null },
          _count: { _all: true },
        }),
        this.prisma.students.groupBy({
          by: ['tenant_id'],
          where: { deleted_at: null, current_status: 'active' },
          _count: { _all: true },
        }),
        this.prisma.staff.groupBy({
          by: ['tenant_id'],
          where: { deleted_at: null },
          _count: { _all: true },
        }),
        this.prisma.payments.groupBy({
          by: ['tenant_id'],
          where: { status: 'completed' },
          _sum: { amount: true },
        }),
      ]);

    const studentBy = new Map(
      studentGroups.map((g) => [g.tenant_id, g._count._all]),
    );
    const activeBy = new Map(
      activeGroups.map((g) => [g.tenant_id, g._count._all]),
    );
    const staffBy = new Map(staffGroups.map((g) => [g.tenant_id, g._count._all]));
    const revenueBy = new Map(
      revenueGroups.map((g) => [g.tenant_id, Number(g._sum.amount ?? 0)]),
    );

    return tenants.map((t) => {
      const students = studentBy.get(t.id) ?? 0;
      const active = activeBy.get(t.id) ?? 0;
      const engagement =
        students > 0 ? Math.round((active / students) * 100) : 0;
      return {
        id: t.id,
        name: t.name,
        level: t.type,
        students,
        staff: staffBy.get(t.id) ?? 0,
        revenue: revenueBy.get(t.id) ?? 0,
        engagement,
      };
    });
  }

  /** Tenant count keyed by institution level (tenants.type). */
  async getTenantCountsByLevel(): Promise<Record<string, number>> {
    const groups = await this.prisma.tenants.groupBy({
      by: ['type'],
      _count: { _all: true },
    });
    const counts: Record<string, number> = {};
    for (const g of groups) {
      if (g.type) counts[g.type] = g._count._all;
    }
    return counts;
  }
}
