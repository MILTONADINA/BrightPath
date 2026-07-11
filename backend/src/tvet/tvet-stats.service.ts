import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TvetStatsService {
  constructor(private prisma: PrismaService) {}

  async getTvetStats(tenantId: string) {
    const [
      totalUnits,
      totalAssessments,
      competentAssessments,
      activeAttachments,
      pendingApprovals,
    ] = await Promise.all([
      this.prisma.competency_units.count({ where: { tenant_id: tenantId } }),
      this.prisma.competency_assessments.count({
        where: { tenant_id: tenantId },
      }),
      this.prisma.competency_assessments.count({
        where: { tenant_id: tenantId, overall_result: 'competent' },
      }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'ongoing' },
      }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'pending' },
      }),
    ]);
    const competencyRate =
      totalAssessments > 0
        ? Math.round((competentAssessments / totalAssessments) * 100)
        : 0;
    return {
      totalCompetencyUnits: totalUnits,
      totalAssessments,
      competentAssessments,
      competencyRate,
      activeAttachments,
      pendingAttachmentApprovals: pendingApprovals,
    };
  }

  async getPrincipalStats(tenantId: string) {
    const [students, staff, units, attachments] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.competency_units.count({ where: { tenant_id: tenantId } }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'ongoing' },
      }),
    ]);
    return {
      students,
      instructors: staff,
      trades: 0,
      partners: 0,
      activeAttachments: attachments,
      competencyUnits: units,
    };
  }

  async getLiaisonStats(tenantId: string) {
    const [active, pending, totalPartners, activePartners] = await Promise.all([
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: 'ongoing' },
      }),
      this.prisma.industry_attachments.count({
        where: { tenant_id: tenantId, status: { in: ['pending', 'approved'] } },
      }),
      this.prisma.industry_partners.count({ where: { tenant_id: tenantId } }),
      this.prisma.industry_partners.count({
        where: { tenant_id: tenantId, is_active: true },
      }),
    ]);
    return {
      totalPartners,
      activePartners,
      activePlacements: active,
      pendingPlacements: pending,
    };
  }

  async getHodStats(tenantId: string) {
    const [units, completed] = await Promise.all([
      this.prisma.competency_units.count({ where: { tenant_id: tenantId } }),
      this.prisma.competency_assessments.count({
        where: { tenant_id: tenantId, overall_result: 'competent' },
      }),
    ]);
    return {
      units,
      instructors: 0,
      trainees: 0,
      completedAssessments: completed,
    };
  }

  getWorkshopStats(_tenantId: string) {
    return { total: 0, available: 0, inUse: 0, maintenance: 0, needsRepair: 0 };
  }

  async getInstructorAssignedUnits(tenantId: string, userId: string) {
    const assessments = await this.prisma.competency_assessments.findMany({
      where: { tenant_id: tenantId, assessor_id: userId },
      select: { unit_id: true },
      distinct: ['unit_id'],
      take: 200,
    });
    const unitIds = assessments.map((a) => a.unit_id);
    if (unitIds.length === 0) return [];
    return this.prisma.competency_units.findMany({
      where: { id: { in: unitIds } },
      include: { programs: true },
      take: 200,
    });
  }

  async getPendingAssessmentsCount(tenantId: string, assessorId: string) {
    return this.prisma.competency_assessments.count({
      where: {
        tenant_id: tenantId,
        assessor_id: assessorId,
        overall_result: 'not_yet_competent',
      },
    });
  }

  async getInstructorTraineeCount(tenantId: string, assessorId: string) {
    const result = await this.prisma.competency_assessments.groupBy({
      by: ['student_id'],
      where: { tenant_id: tenantId, assessor_id: assessorId },
    });
    return result.length;
  }

  async getPendingLogbooksCount(tenantId: string) {
    return this.prisma.attachment_logbooks.count({
      where: { tenant_id: tenantId, supervisor_comments: null },
    });
  }

  // HOD dashboard "Instructor Workload" tab. The portal iterates
  // Object.entries() over this map and reads .units / .hours per instructor,
  // so the contract is a Record<instructorId, { units, hours }> — NOT an array.
  async getInstructorWorkload(
    tenantId: string,
  ): Promise<Record<string, { units: number; hours: number }>> {
    const assignments =
      await this.prisma.tvet_unit_instructor_assignments.findMany({
        where: { tenant_id: tenantId, is_active: true },
        select: { instructor_id: true, competency_unit_id: true },
        take: 1000,
      });
    if (assignments.length === 0) return {};

    const unitIds = [...new Set(assignments.map((a) => a.competency_unit_id))];
    const units = await this.prisma.competency_units.findMany({
      where: { id: { in: unitIds }, tenant_id: tenantId },
      select: { id: true, total_hours: true },
      take: 1000,
    });
    const hoursByUnit = new Map(units.map((u) => [u.id, u.total_hours ?? 0]));

    const workload: Record<string, { units: number; hours: number }> = {};
    for (const a of assignments) {
      const entry = workload[a.instructor_id] ?? { units: 0, hours: 0 };
      entry.units += 1;
      entry.hours += hoursByUnit.get(a.competency_unit_id) ?? 0;
      workload[a.instructor_id] = entry;
    }
    return workload;
  }

  async getCompetencyPassRates(tenantId: string) {
    const assessments = await this.prisma.competency_assessments.findMany({
      where: { tenant_id: tenantId },
      select: { unit_id: true, overall_result: true },
      take: 500,
    });
    const rates: Record<string, { total: number; passed: number }> = {};
    assessments.forEach((a) => {
      if (!rates[a.unit_id]) rates[a.unit_id] = { total: 0, passed: 0 };
      rates[a.unit_id].total++;
      if (a.overall_result === 'competent') rates[a.unit_id].passed++;
    });
    return rates;
  }
}
