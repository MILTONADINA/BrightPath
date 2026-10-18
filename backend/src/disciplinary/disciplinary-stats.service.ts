import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

@Injectable()
export class DisciplinaryStatsService {
  constructor(private prisma: PrismaService) {}

  async getStudentBehaviorSummary(studentId: string, tenantId: string) {
    // R6-04: behavior_incidents is soft-deleted (deleted_at). Every read here
    // must filter deleted_at: null so soft-deleted incidents never leak into a
    // student's behavior summary or its by-type / by-severity rollups.
    const [incidents, totalIncidents, activeSanctions, counselingSessions] =
      await Promise.all([
        this.prisma.behavior_incidents.findMany({
          where: {
            student_id: studentId,
            tenant_id: tenantId,
            deleted_at: null,
          },
          orderBy: { incident_date: 'desc' },
          take: 10,
        }),
        // totalIncidents must be the true (uncapped) count — the `incidents`
        // list above is capped at 10, so incidents.length understated the total
        // and contradicted the uncapped by-type/by-severity rollups below.
        this.prisma.behavior_incidents.count({
          where: {
            student_id: studentId,
            tenant_id: tenantId,
            deleted_at: null,
          },
        }),
        this.prisma.disciplinary_sanctions.findMany({
          where: {
            student_id: studentId,
            tenant_id: tenantId,
            status: 'active',
            // R6-04: sanctions have no own deleted_at; drop those whose required
            // parent incident was soft-deleted so they don't leak into summaries.
            behavior_incidents: { deleted_at: null },
          },
          take: 100,
        }),
        this.prisma.counseling_sessions.count({
          where: { student_id: studentId, tenant_id: tenantId },
        }),
      ]);

    const incidentsByType = await this.prisma.behavior_incidents.groupBy({
      by: ['incident_type'],
      where: { student_id: studentId, tenant_id: tenantId, deleted_at: null },
      _count: true,
    });
    const incidentsBySeverity = await this.prisma.behavior_incidents.groupBy({
      by: ['severity'],
      where: { student_id: studentId, tenant_id: tenantId, deleted_at: null },
      _count: true,
    });

    return {
      recentIncidents: incidents,
      activeSanctions,
      totalCounselingSessions: counselingSessions,
      incidentsByType,
      incidentsBySeverity,
      totalIncidents,
    };
  }

  async getDisciplinaryStats(
    tenantId: string,
    dateRange?: { from: Date; to: Date },
  ) {
    const dateFilter = dateRange
      ? { incident_date: { gte: dateRange.from, lte: dateRange.to } }
      : {};

    // hearing_date is @db.Date: a hearing scheduled for today is still pending.
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);
    const [
      totalIncidents,
      incidentsBySeverity,
      incidentsByType,
      activeSanctions,
      totalSanctions,
      pendingHearings,
      recentIncidents,
    ] = await Promise.all([
      this.prisma.behavior_incidents.count({
        where: { tenant_id: tenantId, deleted_at: null, ...dateFilter },
      }),
      this.prisma.behavior_incidents.groupBy({
        by: ['severity'],
        where: { tenant_id: tenantId, deleted_at: null, ...dateFilter },
        _count: true,
      }),
      this.prisma.behavior_incidents.groupBy({
        by: ['incident_type'],
        where: { tenant_id: tenantId, deleted_at: null, ...dateFilter },
        _count: true,
      }),
      this.prisma.disciplinary_sanctions.count({
        // R6-04: exclude sanctions whose soft-deleted parent incident should no
        // longer count toward the active-sanction KPI (child lacks deleted_at).
        where: {
          tenant_id: tenantId,
          status: 'active',
          behavior_incidents: { deleted_at: null },
        },
      }),
      this.prisma.disciplinary_sanctions.count({
        where: {
          tenant_id: tenantId,
          behavior_incidents: { deleted_at: null },
        },
      }),
      this.prisma.disciplinary_hearings.count({
        where: {
          tenant_id: tenantId,
          decision: 'pending',
          hearing_date: { gte: startOfToday },
          // R6-04: exclude hearings orphaned by a soft-deleted parent incident.
          behavior_incidents: { deleted_at: null },
        },
      }),
      this.prisma.behavior_incidents.findMany({
        where: { tenant_id: tenantId, deleted_at: null },
        include: {
          students: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              admission_number: true,
            },
          },
        },
        orderBy: { incident_date: 'desc' },
        take: 5,
      }),
    ]);

    return {
      totalIncidents,
      incidentsBySeverity,
      incidentsByType,
      activeSanctions,
      totalSanctions,
      pendingHearings,
      recentIncidents,
    };
  }
}
