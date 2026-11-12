import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  REPORT_SNAPSHOT_OPTIONS,
  requireLatestReportPolicy,
} from './university-exam-report-policy.service';
import { UniversityExamReportsSittingsService } from './university-exam-reports-sittings.service';
import {
  reportEnvelope,
  suppressCell,
  type ReportKind,
} from './university-exam-report.helper';

/**
 * FR-020 exam reports. Each report reads inside one REPEATABLE READ snapshot,
 * so the denominator, rows and source watermark describe the same data. Cells
 * below the versioned minimum cohort are suppressed. Page-limited results are
 * labelled page_only.
 */
@Injectable()
export class UniversityExamReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sittings: UniversityExamReportsSittingsService,
  ) {}

  /** Single route dispatch over the closed REPORT_KINDS catalogue (FR-020). */
  async report(
    context: UniversityAuthorizationContext,
    kind: ReportKind,
    limit?: number,
  ) {
    switch (kind) {
      case 'registration':
        return this.registrationReport(context);
      case 'venue-utilisation':
        return this.venueUtilisationReport(context, limit);
      case 'sitting-attendance':
        return this.sittings.sittingAttendanceReport(context);
      case 'grading-version':
        return this.sittings.gradingVersionReport(context);
      default:
        throw new BadRequestException('Unknown exam report kind');
    }
  }

  async registrationReport(context: UniversityAuthorizationContext) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    return this.prisma.$transaction(async (tx) => {
      const policy = await requireLatestReportPolicy(tx, tenantId);
      const groups = await tx.university_exam_registrations.groupBy({
        by: ['status'],
        where: { tenant_id: tenantId },
        _count: { _all: true },
        orderBy: { status: 'asc' },
        take: 100,
      });
      const denominator = await tx.university_exam_registrations.count({
        where: { tenant_id: tenantId },
      });
      const watermark = await tx.university_exam_registrations.aggregate({
        where: { tenant_id: tenantId },
        _max: { created_at: true },
      });
      const covered = groups.reduce((sum, g) => sum + g._count._all, 0);
      return reportEnvelope({
        reportKind: 'registration',
        tenantId,
        policyVersion: policy.policy_version,
        minCohortSize: policy.min_cohort_size,
        sourceWatermark: watermark._max.created_at,
        denominator,
        complete: covered === denominator,
        rows: groups.map((g) => ({
          status: g.status,
          count: suppressCell(g._count._all, policy.min_cohort_size),
        })),
      });
    }, REPORT_SNAPSHOT_OPTIONS);
  }

  async venueUtilisationReport(
    context: UniversityAuthorizationContext,
    limit = 25,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const pageSize = Math.min(Math.max(limit, 1), 100);
    return this.prisma.$transaction(async (tx) => {
      const policy = await requireLatestReportPolicy(tx, tenantId);
      const slots = await tx.university_exam_timetable.findMany({
        where: { tenant_id: tenantId },
        orderBy: { id: 'asc' },
        select: { id: true, exam_venue_id: true },
        take: pageSize,
      });
      const denominator = await tx.university_exam_timetable.count({
        where: { tenant_id: tenantId },
      });
      const venueIds = [
        ...new Set(
          slots.map((s) => s.exam_venue_id).filter((v): v is string => !!v),
        ),
      ];
      const venues = venueIds.length
        ? await tx.university_exam_venues.findMany({
            where: { tenant_id: tenantId, id: { in: venueIds } },
            select: { id: true, capacity: true },
            take: 100,
          })
        : [];
      const seats = slots.length
        ? await tx.university_exam_seat_reservations.groupBy({
            by: ['timetable_id'],
            where: {
              tenant_id: tenantId,
              timetable_id: { in: slots.map((s) => s.id) },
            },
            _count: { _all: true },
            orderBy: { timetable_id: 'asc' },
            take: 100,
          })
        : [];
      const watermark = await tx.university_exam_seat_reservations.aggregate({
        where: { tenant_id: tenantId },
        _max: { created_at: true },
      });
      const capacityByVenue = new Map(venues.map((v) => [v.id, v.capacity]));
      const seatsBySlot = new Map(
        seats.map((s) => [s.timetable_id, s._count._all]),
      );
      return reportEnvelope({
        reportKind: 'venue-utilisation',
        tenantId,
        policyVersion: policy.policy_version,
        minCohortSize: policy.min_cohort_size,
        sourceWatermark: watermark._max.created_at,
        denominator,
        complete: slots.length >= denominator,
        rows: slots.map((slot) => ({
          slot_id: slot.id,
          venue_id: slot.exam_venue_id,
          capacity: slot.exam_venue_id
            ? (capacityByVenue.get(slot.exam_venue_id) ?? null)
            : null,
          seats_reserved: suppressCell(
            seatsBySlot.get(slot.id) ?? 0,
            policy.min_cohort_size,
          ),
        })),
      });
    }, REPORT_SNAPSHOT_OPTIONS);
  }
}
