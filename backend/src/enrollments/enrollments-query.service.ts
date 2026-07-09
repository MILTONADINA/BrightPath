import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

@Injectable()
export class EnrollmentsQueryService {
  constructor(private prisma: PrismaService) {}

  async verifyEnrollmentOwnership(id: string, tenantId: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { deleted_at: null, id, tenant_id: tenantId },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return enrollment;
  }

  async findOne(tenantId: string, id: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { deleted_at: null, id, tenant_id: tenantId },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return enrollment;
  }

  async getClassStats(tenantId: string, classSectionId: string) {
    const [total, active, pending, withdrawn] = await Promise.all([
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          status: { in: ENROLLED_STATUSES },
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          status: 'pending',
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          status: 'withdrawn',
          tenant_id: tenantId,
        },
      }),
    ]);
    const classSection = await this.prisma.class_sections.findFirst({
      where: { id: classSectionId, tenant_id: tenantId },
      select: { capacity: true },
    });
    return {
      total,
      active,
      pending,
      withdrawn,
      capacity: classSection?.capacity,
    };
  }

  async getActiveCount(tenantId: string, classSectionId: string) {
    return this.prisma.student_enrollments.count({
      where: {
        deleted_at: null,
        class_section_id: classSectionId,
        status: { in: ENROLLED_STATUSES },
        tenant_id: tenantId,
      },
    });
  }

  async getStats(tenantId: string, academicYearId?: string) {
    const where: {
      tenant_id: string;
      deleted_at: null;
      academic_year_id?: string;
      status?: string;
    } = { tenant_id: tenantId, deleted_at: null };
    if (academicYearId) where.academic_year_id = academicYearId;
    const whereEnrolled = { ...where, status: { in: ENROLLED_STATUSES } };
    const whereWithdrawn = { ...where, status: 'withdrawn' };
    const [total, active, withdrawn] = await Promise.all([
      this.prisma.student_enrollments.count({ where }),
      this.prisma.student_enrollments.count({ where: whereEnrolled }),
      this.prisma.student_enrollments.count({ where: whereWithdrawn }),
    ]);
    return { total, active, withdrawn };
  }

  async checkExisting(
    tenantId: string,
    studentId: string,
    classSectionId: string,
    academicYearId: string,
    // Default to BOTH currently-enrolled statuses — prod still holds legacy
    // 'active' rows (see enrollment-status.ts), so an idempotency/duplicate
    // guard keyed on 'enrolled' alone would miss them and let a double-enroll
    // slip through (or 500 on the unique constraint).
    status: string | string[] = ENROLLED_STATUSES,
  ) {
    return this.prisma.student_enrollments.findFirst({
      where: {
        deleted_at: null,
        student_id: studentId,
        class_section_id: classSectionId,
        academic_year_id: academicYearId,
        status: Array.isArray(status) ? { in: status } : status,
        tenant_id: tenantId,
      },
    });
  }
}
