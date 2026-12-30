import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';
import { requireCounselingScope } from '../counseling/counseling-organization-scope.helper';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import {
  type DisciplineActor,
  incidentLeafWhere,
  resolveDisciplineScope,
  studentLeafWhere,
} from './disciplinary-sanction-update.helper';

/**
 * FR-020: every count, group and list below predicates tenant AND the school
 * leaf (the row's student in the caller's schools). A student of another school
 * yields the same empty summary as an unknown id. The behaviour summary is a
 * counseling read (feature 10 FR-007): its schools are those where the
 * counseling capability is held (CounselingCapabilityGuard), it needs the
 * caller's own counselor staff row, and it counts only sessions assigned to it.
 */
@Injectable()
export class DisciplinaryStatsService {
  constructor(
    private prisma: PrismaService,
    private access: CounselingLegacyAccessService,
  ) {}

  async getStudentBehaviorSummary(
    studentId: string,
    actor: DisciplineActor,
    actorScope: ActorOrganizationScope | undefined,
  ) {
    const { tenantId } = actor;
    const scope = requireCounselingScope(actorScope);
    const counselorId = await this.access.ownCounselor(tenantId, actor.actorId);
    const incidentWhere = {
      ...incidentLeafWhere(tenantId, scope),
      student_id: studentId,
    };
    const students = studentLeafWhere(tenantId, scope);
    // R6-04: behavior_incidents is soft-deleted (deleted_at). Every read here
    // must filter deleted_at: null so soft-deleted incidents never leak into a
    // student's behavior summary or its by-type / by-severity rollups.
    const [incidents, totalIncidents, activeSanctions, counselingSessions] =
      await Promise.all([
        this.prisma.behavior_incidents.findMany({
          where: incidentWhere,
          omit: { witnesses: true }, // FR-005: the witness partition is not a summary field
          orderBy: { incident_date: 'desc' },
          take: 10,
        }),
        // totalIncidents must be the true (uncapped) count — the `incidents`
        // list above is capped at 10, so incidents.length understated the total
        // and contradicted the uncapped by-type/by-severity rollups below.
        this.prisma.behavior_incidents.count({ where: incidentWhere }),
        this.prisma.disciplinary_sanctions.findMany({
          where: {
            student_id: studentId,
            tenant_id: tenantId,
            status: 'active',
            students,
            // R6-04: sanctions have no own deleted_at; drop those whose required
            // parent incident was soft-deleted so they don't leak into summaries.
            behavior_incidents: incidentLeafWhere(tenantId, scope),
          },
          take: 100,
        }),
        this.prisma.counseling_sessions.count({
          where: {
            student_id: studentId,
            tenant_id: tenantId,
            students,
            counselor_id: counselorId,
          },
        }),
      ]);

    const incidentsByType = await this.prisma.behavior_incidents.groupBy({
      by: ['incident_type'],
      where: incidentWhere,
      _count: true,
    });
    const incidentsBySeverity = await this.prisma.behavior_incidents.groupBy({
      by: ['severity'],
      where: incidentWhere,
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
    actor: DisciplineActor,
    dateRange?: { from: Date; to: Date },
  ) {
    const { tenantId } = actor;
    const scope = await resolveDisciplineScope(
      this.prisma,
      actor,
      DISCIPLINE_MANAGE_ROLES,
    );
    const leaf = incidentLeafWhere(tenantId, scope);
    const students = studentLeafWhere(tenantId, scope);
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
        where: { ...leaf, ...dateFilter },
      }),
      this.prisma.behavior_incidents.groupBy({
        by: ['severity'],
        where: { ...leaf, ...dateFilter },
        _count: true,
      }),
      this.prisma.behavior_incidents.groupBy({
        by: ['incident_type'],
        where: { ...leaf, ...dateFilter },
        _count: true,
      }),
      this.prisma.disciplinary_sanctions.count({
        // R6-04: exclude sanctions whose soft-deleted parent incident should no
        // longer count toward the active-sanction KPI (child lacks deleted_at).
        where: {
          tenant_id: tenantId,
          status: 'active',
          students,
          behavior_incidents: leaf,
        },
      }),
      this.prisma.disciplinary_sanctions.count({
        where: { tenant_id: tenantId, students, behavior_incidents: leaf },
      }),
      this.prisma.disciplinary_hearings.count({
        where: {
          tenant_id: tenantId,
          decision: 'pending',
          hearing_date: { gte: startOfToday },
          // R6-04: exclude hearings orphaned by a soft-deleted parent incident.
          behavior_incidents: leaf,
        },
      }),
      this.prisma.behavior_incidents.findMany({
        where: leaf,
        omit: { witnesses: true }, // FR-005: the witness partition is not a stats field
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
