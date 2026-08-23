import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { uniqueByOrganization } from './owner-dashboard.helper';
import { buildOwnerInvoiceWhere } from './owner-invoice-scope.helper';
import {
  loadAllOwnerSchools,
  loadAllPrincipalRoles,
} from './owner-complete-read.helper';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';

@Injectable()
export class OwnerDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardSchools(
    tenantId: string,
    search?: string,
    organizationId?: string,
    actorUserId?: string,
  ) {
    if (organizationId) {
      await assertOrganizationInTenant(
        this.prisma,
        tenantId,
        organizationId,
        actorUserId ?? '',
      );
    }
    const schools = await loadAllOwnerSchools(
      this.prisma,
      tenantId,
      search,
      organizationId,
    );
    const organizationWhere = organizationId
      ? { organization_id: organizationId }
      : {};

    const [studentCounts, staffCounts] = await Promise.all([
      this.prisma.students.groupBy({
        by: ['organization_id'],
        where: {
          tenant_id: tenantId,
          ...organizationWhere,
          deleted_at: null,
          current_status: 'active',
        },
        _count: { id: true },
      }),
      this.prisma.staff.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
        _count: { id: true },
      }),
    ]);

    const studentCountMap = new Map<string | null, number>(
      studentCounts.map((s) => [s.organization_id, s._count.id]),
    );
    const staffCountMap = new Map<string | null, number>(
      staffCounts.map((s) => [s.organization_id, s._count.id]),
    );

    const principalIds = schools
      .map((s) => s.principal_id)
      .filter((id): id is string => !!id);
    const principals =
      principalIds.length > 0
        ? await this.prisma.profiles.findMany({
            // INV-TENANCY-001: owner enrichment still needs an explicit tenant
            // predicate because backend Prisma bypasses RLS.
            where: { id: { in: principalIds }, tenant_id: tenantId },
            select: { id: true, full_name: true },
            take: principalIds.length,
          })
        : [];
    const principalMap = new Map(principals.map((p) => [p.id, p.full_name]));

    // R67: collapse to one row per organization — students/staff counts are
    // org-wide, so one-row-per-school would repeat the same total on every
    // sibling school (over-count). Mirrors the fixed getSchoolComparison.
    return uniqueByOrganization(schools).map((school) => ({
      id: school.id,
      name: school.name,
      status: school.is_active ? 'active' : 'inactive',
      student_count: studentCountMap.get(school.organization_id) ?? 0,
      staff_count: staffCountMap.get(school.organization_id) ?? 0,
      principal_name: school.principal_id
        ? (principalMap.get(school.principal_id) ?? null)
        : null,
    }));
  }

  async getDashboardMetrics(tenantId: string) {
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    const recentEnrollments = await this.prisma.students.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        enrollment_date: { gte: threeMonthsAgo },
      },
    });
    const schools = await loadAllOwnerSchools(this.prisma, tenantId);
    // R9-12: sum money in the database with groupBy/_sum instead of loading a
    // take:500-capped row set and summing in JS — a partial sum is
    // mathematically wrong for any tenant with >500 invoices and there is no
    // ordering that makes it correct. groupBy aggregates the WHOLE set.
    const invoiceSums = await this.prisma.invoices.groupBy({
      by: ['organization_id'],
      where: buildOwnerInvoiceWhere(tenantId),
      _sum: { total_amount: true, amount_paid: true },
    });

    const invoicesByOrg = new Map<
      string,
      { totalInvoiced: number; totalPaid: number }
    >();
    for (const row of invoiceSums) {
      const orgId = row.organization_id ?? '';
      invoicesByOrg.set(orgId, {
        totalInvoiced: Number(row._sum.total_amount || 0),
        totalPaid: Number(row._sum.amount_paid || 0),
      });
    }

    // R67: invoices carry only organization_id, so the collection rate is
    // org-wide — collapse to one row per organization (mirrors
    // getDashboardSchools) instead of repeating the same rate per sibling school.
    const collectionRates = uniqueByOrganization(schools).map((school) => {
      const orgData = invoicesByOrg.get(school.organization_id ?? '') ?? {
        totalInvoiced: 0,
        totalPaid: 0,
      };
      return {
        schoolId: school.id,
        schoolName: school.name,
        rate:
          orgData.totalInvoiced > 0
            ? Math.round((orgData.totalPaid / orgData.totalInvoiced) * 100)
            : 0,
      };
    });

    return { recentEnrollments, collectionRates };
  }

  async getSchoolsWithPrincipals(tenantId: string) {
    const schools = await loadAllOwnerSchools(this.prisma, tenantId);

    // BDB-7: batch the principal lookup — the old shape ran 2 queries per
    // school (up to 200 round trips on the owner dashboard). Two grouped
    // queries now serve every school.
    const orgIds = [
      ...new Set(
        schools
          .map((s) => s.organization_id)
          .filter((x): x is string => x != null),
      ),
    ];
    const principalRoles = orgIds.length
      ? await loadAllPrincipalRoles(this.prisma, tenantId, orgIds)
      : [];
    const principalByOrg = new Map(
      principalRoles.map((r) => [r.organization_id, r.user_id]),
    );
    const profileIds = [...new Set(principalByOrg.values())];
    const profiles = profileIds.length
      ? await this.prisma.profiles.findMany({
          // INV-TENANCY-001: role-derived profile IDs do not replace the
          // mandatory tenant predicate on a service-role query.
          where: { id: { in: profileIds }, tenant_id: tenantId },
          select: { id: true, full_name: true, email: true },
          take: profileIds.length,
        })
      : [];
    const profileById = new Map(profiles.map((p) => [p.id, p]));

    return schools.map((school) => {
      const principalId = school.organization_id
        ? principalByOrg.get(school.organization_id)
        : undefined;
      const profile = principalId ? profileById.get(principalId) : undefined;
      const principalInfo = profile
        ? { name: profile.full_name, email: profile.email }
        : null;
      return {
        id: school.id,
        name: school.name,
        is_active: school.is_active,
        principal: principalInfo,
      };
    });
  }
}
