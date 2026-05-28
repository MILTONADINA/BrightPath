import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EnrollmentsQueryService {
  constructor(private prisma: PrismaService) {}

  async verifyEnrollmentOwnership(id: string, tenantId: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return enrollment;
  }

  async findOne(tenantId: string, id: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { id, tenant_id: tenantId },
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
        where: { class_section_id: classSectionId, tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.count({
        where: {
          class_section_id: classSectionId,
          status: 'enrolled',
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
          class_section_id: classSectionId,
          status: 'pending',
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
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
        class_section_id: classSectionId,
        status: 'enrolled',
        tenant_id: tenantId,
      },
    });
  }

  async getStats(tenantId: string, academicYearId?: string) {
    const where = academicYearId
      ? { academic_year_id: academicYearId, tenant_id: tenantId }
      : { tenant_id: tenantId };
    const whereEnrolled = academicYearId
      ? {
          academic_year_id: academicYearId,
          status: 'enrolled',
          tenant_id: tenantId,
        }
      : { status: 'enrolled', tenant_id: tenantId };
    const whereWithdrawn = academicYearId
      ? {
          academic_year_id: academicYearId,
          status: 'withdrawn',
          tenant_id: tenantId,
        }
      : { status: 'withdrawn', tenant_id: tenantId };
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
    status = 'enrolled',
  ) {
    return this.prisma.student_enrollments.findFirst({
      where: {
        student_id: studentId,
        class_section_id: classSectionId,
        academic_year_id: academicYearId,
        status,
        tenant_id: tenantId,
      },
    });
  }
}
