import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  type UniversityAuthorizationContext,
  universityOrganizationWhere,
} from './university-authorization-context.helper';

/**
 * UniversityRegistrarDashboardService — registrar / student-records reporting.
 * Owns the queries over student_enrollments and transcript_requests plus the
 * recent-students roster read, split out of UniversityDashboardService.
 */
@Injectable()
export class UniversityRegistrarDashboardService {
  constructor(private prisma: PrismaService) {}

  async getRegistrarStats(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const organization = universityOrganizationWhere(context);
    const [totalStudents, activeEnrollments, transcriptRequests] =
      await Promise.all([
        this.prisma.students.count({
          where: { tenant_id: tenantId, deleted_at: null, ...organization },
        }),
        this.prisma.student_enrollments.count({
          // R46-02: tenant-scope the active-enrollment count. Without tenant_id
          // (Prisma bypasses RLS) the registrar dashboard would report the
          // platform-wide active-enrollment total across every tenant.
          // Status drift: the canonical currently-enrolled value is 'enrolled'
          // (schema default + enrollments module), but legacy PROD rows hold
          // 'active'. Filter BOTH via ENROLLED_STATUSES so neither write-path's
          // rows are silently dropped from the KPI.
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            status: { in: ENROLLED_STATUSES },
            students: {
              tenant_id: tenantId,
              deleted_at: null,
              ...organization,
            },
          },
        }),
        this.prisma.transcript_requests.count({
          where: {
            tenant_id: tenantId,
            status: 'pending',
            students: { tenant_id: tenantId, ...organization },
          },
        }),
      ]);
    return {
      totalStudents,
      activeEnrollments: activeEnrollments || 0,
      // No inbound university-admissions entity exists in the current domain.
      // `university_applications` records this tenant's own secondary students
      // applying OUT to external universities, so counting it here would be a
      // category error. Preserve the key but say the KPI is unavailable.
      pendingApplications: null,
      transcriptRequests,
    };
  }

  async getRecentStudents(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...universityOrganizationWhere(context),
      },
      orderBy: { created_at: 'desc' },
      take: 10,
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        current_status: true,
        created_at: true,
      },
    });
    return students.map((s) => ({
      id: s.id,
      first_name: s.first_name,
      last_name: s.last_name,
      admission_number: s.admission_number,
      status: s.current_status,
      created_at: s.created_at,
    }));
  }

  async getTranscriptRequests(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    return this.prisma.transcript_requests.findMany({
      where: {
        tenant_id: tenantId,
        students: {
          tenant_id: tenantId,
          ...universityOrganizationWhere(context),
        },
      },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
        users_transcript_requests_requested_byTousers: {
          select: { email: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
