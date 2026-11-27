import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import type { InvigilatorState } from './university-exam-invigilator-lifecycle.helper';

/** Shape returned for each invigilator assignment, enriched with names. */
export interface ExamInvigilatorRow {
  id: string;
  tenant_id: string;
  tertiary_exam_timetable_id: string | null;
  staff_id: string | null;
  exam_venue_id: string | null;
  staff_name: string | null;
  venue_name: string | null;
  lifecycle_status: string;
  lifecycle_version: number;
  created_at: Date;
  updated_at: Date;
}

/**
 * UniversityExamInvigilatorsReadService — lists tertiary-exam invigilator
 * assignments (GET /university/exams/invigilators). Tenant is resolved from
 * the JWT, never the request. Read-only counterpart to the venues service
 * that owns the assignment writes.
 */
@Injectable()
export class UniversityExamInvigilatorsReadService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List invigilator assignments for the tenant, optionally filtered by the
   * tertiary exam timetable entry and/or lifecycle state (FR-011). Enriches
   * each row with staff + venue names.
   */
  async listInvigilators(
    context: UniversityAuthorizationContext,
    timetableId?: string,
    status?: InvigilatorState,
  ): Promise<ExamInvigilatorRow[]> {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;

    const where: Prisma.university_exam_invigilatorsWhereInput = {
      tenant_id: tenantId,
    };
    if (timetableId) where.tertiary_exam_timetable_id = timetableId;
    if (status) where.lifecycle_status = status;

    const rows = await this.prisma.university_exam_invigilators.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    const staffIds = [
      ...new Set(rows.map((r) => r.staff_id).filter((v): v is string => !!v)),
    ];
    const venueIds = [
      ...new Set(
        rows.map((r) => r.exam_venue_id).filter((v): v is string => !!v),
      ),
    ];

    const [staff, venues] = await Promise.all([
      staffIds.length
        ? this.prisma.staff.findMany({
            // prisma-scan-allow-unbounded: bounded by the staff_id IN (...) set
            // derived from the already-capped (take:100) invigilator rows above.
            where: {
              id: { in: staffIds },
              tenant_id: tenantId,
              deleted_at: null,
            },
            select: { id: true, profiles: { select: { full_name: true } } },
          })
        : Promise.resolve([]),
      venueIds.length
        ? this.prisma.university_exam_venues.findMany({
            // prisma-scan-allow-unbounded: bounded by the venue_id IN (...) set
            // derived from the already-capped (take:100) invigilator rows above.
            where: { id: { in: venueIds }, tenant_id: tenantId },
            select: { id: true, venue_name: true },
          })
        : Promise.resolve([]),
    ]);

    const staffName = new Map(
      staff.map((s) => [s.id, s.profiles?.full_name ?? null]),
    );
    const venueName = new Map(venues.map((v) => [v.id, v.venue_name]));

    return rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      tertiary_exam_timetable_id: r.tertiary_exam_timetable_id,
      staff_id: r.staff_id,
      exam_venue_id: r.exam_venue_id,
      staff_name: r.staff_id ? (staffName.get(r.staff_id) ?? null) : null,
      venue_name: r.exam_venue_id
        ? (venueName.get(r.exam_venue_id) ?? null)
        : null,
      lifecycle_status: r.lifecycle_status,
      lifecycle_version: r.lifecycle_version,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
  }
}
