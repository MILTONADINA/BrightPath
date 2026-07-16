import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TvetStatsService {
  constructor(private prisma: PrismaService) {}

  async getTvetStats(tenantId: string) {
    const t = { tenant_id: tenantId };
    const competent = { ...t, overall_result: 'competent' };
    const ong = { ...t, status: 'ongoing' };
    const pend = { ...t, status: 'pending' };
    const [units, total, comp, ongoing, pending] = await Promise.all([
      this.prisma.competency_units.count({ where: t }),
      this.prisma.competency_assessments.count({ where: t }),
      this.prisma.competency_assessments.count({ where: competent }),
      this.prisma.industry_attachments.count({ where: ong }),
      this.prisma.industry_attachments.count({ where: pend }),
    ]);
    const competencyRate = total > 0 ? Math.round((comp / total) * 100) : 0;
    return {
      totalCompetencyUnits: units,
      totalAssessments: total,
      competentAssessments: comp,
      competencyRate,
      activeAttachments: ongoing,
      pendingAttachmentApprovals: pending,
    };
  }

  async getPrincipalStats(tenantId: string) {
    const t = { tenant_id: tenantId };
    const active = { ...t, deleted_at: null };
    const ong = { ...t, status: 'ongoing' };
    const [students, staff, units, ongoing, trades, partners] =
      await Promise.all([
        this.prisma.students.count({ where: active }),
        this.prisma.staff.count({ where: active }),
        this.prisma.competency_units.count({ where: t }),
        this.prisma.industry_attachments.count({ where: ong }),
        this.prisma.trade_departments.count({ where: t }),
        this.prisma.industry_partners.count({ where: t }),
      ]);
    return {
      students,
      instructors: staff,
      trades,
      partners,
      activeAttachments: ongoing,
      competencyUnits: units,
    };
  }

  async getLiaisonStats(tenantId: string) {
    const t = { tenant_id: tenantId };
    const [ongoing, pending, total, active] = await Promise.all([
      this.prisma.industry_attachments.count({
        where: { ...t, status: 'ongoing' },
      }),
      this.prisma.industry_attachments.count({
        where: { ...t, status: { in: ['pending', 'approved'] } },
      }),
      this.prisma.industry_partners.count({ where: t }),
      this.prisma.industry_partners.count({ where: { ...t, is_active: true } }),
    ]);
    return {
      totalPartners: total,
      activePartners: active,
      activePlacements: ongoing,
      pendingPlacements: pending,
    };
  }

  async getHodStats(tenantId: string) {
    const t = { tenant_id: tenantId };
    const active = { ...t, deleted_at: null };
    const competent = { ...t, overall_result: 'competent' };
    const [units, completed, instructors, trainees] = await Promise.all([
      this.prisma.competency_units.count({ where: t }),
      this.prisma.competency_assessments.count({ where: competent }),
      this.prisma.staff.count({ where: active }),
      this.prisma.students.count({ where: active }),
    ]);
    return { units, instructors, trainees, completedAssessments: completed };
  }

  // Aggregate tvet_equipment by status into the four dashboard buckets, mapping
  // storage vocabulary (default 'operational', plus the UI status family).
  async getWorkshopStats(tenantId: string) {
    const rows = await this.prisma.tvet_equipment.groupBy({
      by: ['status'],
      where: { tenant_id: tenantId },
      _count: { status: true },
    });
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

  // assessor_id holds a staff.id but callers pass the auth user id.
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
    const assessments = await this.prisma.competency_assessments.findMany({
      where: { tenant_id: tenantId, assessor_id: assessorId },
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
  // Contract is Record<instructorId, {units,hours}> — portal reads via entries.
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
    const groups = await this.prisma.competency_assessments.groupBy({
      by: ['unit_id', 'overall_result'],
      where: { tenant_id: tenantId },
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
