import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  countInstructorPendingLogbooks,
  countInstructorTrainees,
  findInstructorAssignedUnits,
} from './tvet-instructor-scope.helper';
// prettier-ignore
import { overviewTvetStats, principalTvetStats } from './tvet-principal-stats.helper';
import {
  TVET_HOD_DASHBOARD_ROLES,
  TVET_LIAISON_DASHBOARD_ROLES,
  TVET_WORKSHOP_DASHBOARD_ROLES,
} from './tvet-dashboard-access';
import {
  competencyAssessmentOrganizationWhere,
  competencyUnitOrganizationWhere,
  resolveTvetOrganizationScope,
} from './tvet-organization-scope.helper';
import { queryInstructorWorkload } from './tvet-stats-workload.helper';

@Injectable()
export class TvetStatsService {
  constructor(private prisma: PrismaService) {}

  async getTvetStats(tenantId: string, actorUserId: string) {
    return overviewTvetStats(this.prisma, tenantId, actorUserId);
  }

  async getPrincipalStats(tenantId: string, actorUserId: string) {
    return principalTvetStats(this.prisma, tenantId, actorUserId);
  }

  async getLiaisonStats(tenantId: string, actorUserId: string) {
    const scope = await resolveTvetOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TVET_LIAISON_DASHBOARD_ROLES,
    );
    const t = { tenant_id: tenantId };
    const attachmentScope = scope.tenantWide
      ? {}
      : { students: { organization_id: { in: scope.organizationIds } } };
    const [ongoing, pending, total, active] = await Promise.all([
      this.prisma.industry_attachments.count({
        where: { ...t, ...attachmentScope, status: 'ongoing' },
      }),
      this.prisma.industry_attachments.count({
        where: {
          ...t,
          ...attachmentScope,
          status: { in: ['pending', 'approved'] },
        },
      }),
      scope.tenantWide
        ? this.prisma.industry_partners.count({ where: t })
        : Promise.resolve(0),
      scope.tenantWide
        ? this.prisma.industry_partners.count({
            where: { ...t, is_active: true },
          })
        : Promise.resolve(0),
    ]);
    return {
      totalPartners: total,
      activePartners: active,
      activePlacements: ongoing,
      pendingPlacements: pending,
    };
  }

  async getHodStats(tenantId: string, actorUserId: string) {
    const scope = await resolveTvetOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TVET_HOD_DASHBOARD_ROLES,
    );
    const t = { tenant_id: tenantId };
    const org = scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } };
    const active = { ...t, ...org, deleted_at: null };
    const competent = {
      ...t,
      ...competencyAssessmentOrganizationWhere(scope),
      overall_result: 'competent',
    };
    const [units, completed, instructors, trainees] = await Promise.all([
      this.prisma.competency_units.count({
        where: { ...t, ...competencyUnitOrganizationWhere(scope) },
      }),
      this.prisma.competency_assessments.count({ where: competent }),
      this.prisma.staff.count({ where: active }),
      this.prisma.students.count({ where: active }),
    ]);
    return { units, instructors, trainees, completedAssessments: completed };
  }

  async getWorkshopStats(tenantId: string, actorUserId: string) {
    const scope = await resolveTvetOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TVET_WORKSHOP_DASHBOARD_ROLES,
    );
    const rows = scope.tenantWide
      ? await this.prisma.tvet_equipment.groupBy({
          by: ['status'],
          where: { tenant_id: tenantId },
          _count: { status: true },
        })
      : [];
    const sum = (p: (s: string) => boolean) =>
      rows.filter((r) => p(r.status)).reduce((a, r) => a + r._count.status, 0);
    const rep = ['needs_repair', 'broken', 'repair', 'out_of_order'];
    return {
      total: sum(() => true),
      available: sum((s) => s === 'operational' || s === 'available'),
      inUse: sum((s) => s === 'in_use'),
      maintenance: sum((s) => s === 'maintenance' || s === 'under_maintenance'),
      needsRepair: sum((s) => rep.includes(s)),
    };
  }

  private async resolveAssessorStaffId(tenantId: string, userId: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    return staff?.id ?? null;
  }
  async getInstructorAssignedUnits(tenantId: string, userId: string) {
    const assessorId = await this.resolveAssessorStaffId(tenantId, userId);
    if (!assessorId) return [];
    return findInstructorAssignedUnits(this.prisma, tenantId, assessorId);
  }
  async getPendingAssessmentsCount(tenantId: string, userId: string) {
    const assessorId = await this.resolveAssessorStaffId(tenantId, userId);
    if (!assessorId) return 0;
    return this.prisma.competency_assessments.count({
      where: {
        tenant_id: tenantId,
        assessor_id: assessorId,
        overall_result: 'not_yet_competent',
      },
    });
  }
  async getInstructorTraineeCount(tenantId: string, userId: string) {
    const assessorId = await this.resolveAssessorStaffId(tenantId, userId);
    if (!assessorId) return 0;
    return countInstructorTrainees(this.prisma, tenantId, assessorId);
  }
  async getPendingLogbooksCount(tenantId: string, userId?: string) {
    if (userId) {
      const instructorId = await this.resolveAssessorStaffId(tenantId, userId);
      if (!instructorId) return 0;
      return countInstructorPendingLogbooks(
        this.prisma,
        tenantId,
        instructorId,
      );
    }
    return this.prisma.attachment_logbooks.count({
      where: { tenant_id: tenantId, supervisor_comments: null },
    });
  }
  async getInstructorWorkload(
    tenantId: string,
  ): Promise<Record<string, { units: number; hours: number }>> {
    return queryInstructorWorkload(this.prisma, tenantId);
  }

  async getCompetencyPassRates(tenantId: string, actorUserId: string) {
    const scope = await resolveTvetOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TVET_HOD_DASHBOARD_ROLES,
    );
    const groups = await this.prisma.competency_assessments.groupBy({
      by: ['unit_id', 'overall_result'],
      where: {
        tenant_id: tenantId,
        ...competencyAssessmentOrganizationWhere(scope),
      },
      _count: true,
    });
    const rates: Record<string, { total: number; passed: number }> = {};
    for (const g of groups) {
      const n = Number(g._count) || 0;
      if (!rates[g.unit_id]) rates[g.unit_id] = { total: 0, passed: 0 };
      rates[g.unit_id].total += n;
      if (g.overall_result === 'competent') rates[g.unit_id].passed += n;
    }
    return rates;
  }
}
