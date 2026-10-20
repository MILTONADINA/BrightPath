import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  loadSchoolBasic,
  type SchoolBasic,
} from './organization-school-basic.helper';
import {
  type ActorOrganizationScope,
  resolveActorRoleRows,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { normalizeRole } from '../auth/app-roles';
import { TenantOnboardingQueryDto } from './dto/tenant-onboarding-query.dto';
import {
  loadTenantOnboardingPage,
  type TenantOnboardingPage,
} from './organization-onboarding-status.helper';

export type { SchoolBasic } from './organization-school-basic.helper';
export type {
  TenantOnboarding,
  TenantOnboardingPage,
} from './organization-onboarding-status.helper';

export interface OrgSchool {
  id: string;
  name: string;
  student_count: number;
  staff_count: number;
  status: string;
}

export interface OrgMetrics {
  totalSchools: number;
  totalStudents: number;
  totalStaff: number;
  activeSchools: number;
  schools: OrgSchool[];
}

@Injectable()
export class OrganizationMetricsService {
  constructor(private prisma: PrismaService) {}

  async getOrgMetrics(tenantId: string): Promise<OrgMetrics> {
    // schoolList is a bounded display preview; the totals are DB-side counts
    // over the FULL set. Deriving totalSchools from a take:100 page capped the
    // headline at 100 while totalStudents/totalStaff (count()) showed the true
    // population — an inconsistent, undercounted headline for a group/board
    // tenant with >100 schools. count() mirrors the sibling org services.
    const [schools, schoolCount, activeSchoolCount, studentCount, staffCount] =
      await Promise.all([
        this.prisma.organizations.findMany({
          where: { tenant_id: tenantId },
          select: {
            id: true,
            name: true,
            is_active: true,
            _count: {
              select: {
                students: {
                  where: { deleted_at: null, current_status: 'active' },
                },
                staff: { where: { deleted_at: null } },
              },
            },
          },
          take: 100,
        }),
        this.prisma.organizations.count({ where: { tenant_id: tenantId } }),
        this.prisma.organizations.count({
          where: { tenant_id: tenantId, is_active: true },
        }),
        this.prisma.students.count({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            current_status: 'active',
          },
        }),
        this.prisma.staff.count({
          where: { tenant_id: tenantId, deleted_at: null },
        }),
      ]);

    const schoolList: OrgSchool[] = schools.map((s) => ({
      id: s.id,
      name: s.name,
      status: s.is_active ? 'active' : 'suspended',
      student_count: s._count.students,
      staff_count: s._count.staff,
    }));

    return {
      totalSchools: schoolCount,
      totalStudents: studentCount,
      totalStaff: staffCount,
      activeSchools: activeSchoolCount,
      schools: schoolList,
    };
  }

  getTenantOnboardingStatus(
    query?: TenantOnboardingQueryDto,
  ): Promise<TenantOnboardingPage> {
    return loadTenantOnboardingPage(this.prisma, query);
  }

  /** School profile read through an already-resolved school scope. */
  getSchoolBasic(
    tenantId: string,
    schoolId: string,
    scope: ActorOrganizationScope,
  ): Promise<SchoolBasic | null> {
    return loadSchoolBasic(this.prisma, tenantId, schoolId, scope);
  }

  /**
   * INV-TENANCY-013: scope = the actor's own role rows in this tenant. This
   * route is open to every authenticated role, so a learner/parent row with no
   * school is NOT tenant-wide authority (only a staff row may be).
   */
  async getSchoolBasicForActor(
    tenantId: string,
    schoolId: string,
    actorUserId: string,
  ): Promise<SchoolBasic | null> {
    const rows = await resolveActorRoleRows(this.prisma, tenantId, actorUserId);
    const scope = scopeFromRoleRows(
      rows.filter((row) => {
        const role = normalizeRole(row.role);
        const endUser = role === 'student' || role === 'parent';
        return !(endUser && (row.organization_id ?? null) === null);
      }),
    );
    return loadSchoolBasic(this.prisma, tenantId, schoolId, scope);
  }

  async getOrganizationById(tenantId: string) {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        created_at: true,
        subscription_tier: true,
        features: true,
      },
    });

    if (!tenant) {
      return null;
    }

    return tenant;
  }
}
