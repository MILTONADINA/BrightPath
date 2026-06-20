import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * UniversityRegistrarDashboardService — registrar / student-records reporting.
 * Owns the queries over student_enrollments and transcript_requests plus the
 * recent-students roster read, split out of UniversityDashboardService.
 */
@Injectable()
export class UniversityRegistrarDashboardService {
  constructor(private prisma: PrismaService) {}

  async getRegistrarStats(tenantId: string) {
    const [totalStudents, activeEnrollments, transcriptRequests] =
      await Promise.all([
        this.prisma.students.count({
          where: { tenant_id: tenantId, deleted_at: null },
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
          },
        }),
        this.prisma.transcript_requests.count({
          where: { tenant_id: tenantId, status: 'pending' },
        }),
      ]);
    return {
      totalStudents,
      activeEnrollments: activeEnrollments || 0,
      pendingApplications: 0,
      transcriptRequests,
    };
  }

  async getRecentStudents(tenantId: string) {
    const students = await this.prisma.students.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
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

  async getTranscriptRequests(tenantId: string) {
    return this.prisma.transcript_requests.findMany({
      where: { tenant_id: tenantId },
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
