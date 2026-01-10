import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface EnrollmentFilters {
  classSectionId?: string;
  academicYearId?: string;
  status?: string;
}

@Injectable()
export class EnrollmentsService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // FETCH ENROLLMENTS
  // ============================================

  async findAll(filters?: EnrollmentFilters) {
    const where: {
      class_section_id?: string;
      academic_year_id?: string;
      status?: string;
    } = {};
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.academicYearId)
      where.academic_year_id = filters.academicYearId;
    if (filters?.status) where.status = filters.status;
    return this.prisma.student_enrollments.findMany({
      where,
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
      orderBy: { created_at: 'desc' },
    });
  }

  async findByStudent(studentId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { student_id: studentId },
      include: {
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { id: true, name: true } },
          },
        },
        academic_years: { select: { id: true, name: true } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findByStudentDetailed(studentId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { student_id: studentId },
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
        academic_years: {
          select: { id: true, name: true, start_date: true, end_date: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findByClass(classSectionId: string, status = 'enrolled') {
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: classSectionId, status },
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
      orderBy: { students: { last_name: 'asc' } },
    });
  }

  async findByClassDetailed(classSectionId: string, status = 'enrolled') {
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: classSectionId, status },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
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
      orderBy: { created_at: 'desc' },
    });
  }

  async getClassStats(classSectionId: string) {
    const [total, active, pending, withdrawn] = await Promise.all([
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId },
      }),
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId, status: 'enrolled' },
      }),
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId, status: 'pending' },
      }),
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId, status: 'withdrawn' },
      }),
    ]);
    const classSection = await this.prisma.class_sections.findUnique({
      where: { id: classSectionId },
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

  async getActiveCount(classSectionId: string) {
    return this.prisma.student_enrollments.count({
      where: { class_section_id: classSectionId, status: 'enrolled' },
    });
  }

  // ============================================
  // CRUD
  // ============================================

  async findOne(id: string) {
    const enrollment = await this.prisma.student_enrollments.findUnique({
      where: { id },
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

  async create(data: {
    student_id: string;
    class_section_id: string;
    grade_level_id: string;
    academic_year_id: string;
    tenant_id: string;
    enrollment_date?: string;
  }) {
    return this.prisma.student_enrollments.create({
      data: {
        student_id: data.student_id,
        class_section_id: data.class_section_id,
        grade_level_id: data.grade_level_id,
        academic_year_id: data.academic_year_id,
        tenant_id: data.tenant_id,
        enrollment_date: data.enrollment_date
          ? new Date(data.enrollment_date)
          : new Date(),
        status: 'enrolled',
      },
    });
  }

  async update(id: string, updates: { status?: string }) {
    return this.prisma.student_enrollments.update({
      where: { id },
      data: { status: updates.status },
    });
  }

  async delete(id: string) {
    return this.prisma.student_enrollments.delete({ where: { id } });
  }

  // ============================================
  // WITHDRAWAL / TRANSFER / COMPLETE
  // ============================================

  async withdraw(id: string, reason: string) {
    // Schema uses transfer_details JSON for withdrawal info
    return this.prisma.student_enrollments.update({
      where: { id },
      data: {
        status: 'withdrawn',
        transfer_details: {
          withdrawal_reason: reason,
          withdrawn_at: new Date().toISOString(),
        },
      },
    });
  }

  async transfer(
    id: string,
    newClassSectionId: string,
    newGradeLevelId?: string,
  ) {
    const existing = await this.prisma.student_enrollments.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Enrollment not found');
    // Update existing to transferred with details
    await this.prisma.student_enrollments.update({
      where: { id },
      data: {
        status: 'transferred',
        transfer_details: {
          transferred_to: newClassSectionId,
          transferred_at: new Date().toISOString(),
        },
      },
    });
    // Create new enrollment
    return this.prisma.student_enrollments.create({
      data: {
        student_id: existing.student_id,
        class_section_id: newClassSectionId,
        grade_level_id: newGradeLevelId ?? existing.grade_level_id,
        academic_year_id: existing.academic_year_id,
        tenant_id: existing.tenant_id,
        enrollment_date: new Date(),
        status: 'enrolled',
      },
    });
  }

  async complete(id: string) {
    return this.prisma.student_enrollments.update({
      where: { id },
      data: { status: 'completed', completion_date: new Date() },
    });
  }

  // ============================================
  // BULK OPERATIONS
  // ============================================

  async bulkEnroll(
    enrollments: {
      student_id: string;
      class_section_id: string;
      grade_level_id: string;
      academic_year_id: string;
      tenant_id: string;
    }[],
  ) {
    return this.prisma.student_enrollments.createMany({
      data: enrollments.map((e) => ({
        ...e,
        status: 'enrolled',
        enrollment_date: new Date(),
      })),
    });
  }

  async bulkEnrollStudents(
    studentIds: string[],
    classSectionId: string,
    gradeLevelId: string,
    academicYearId: string,
    tenantId: string,
  ) {
    const results = {
      enrolled: [] as { id: string }[],
      failed: [] as string[],
    };
    for (const studentId of studentIds) {
      try {
        const enrollment = await this.create({
          student_id: studentId,
          class_section_id: classSectionId,
          grade_level_id: gradeLevelId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
        });
        results.enrolled.push(enrollment);
      } catch {
        results.failed.push(studentId);
      }
    }
    return results;
  }

  async promote(
    fromClassSectionId: string,
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { class_section_id: fromClassSectionId, status: 'enrolled' },
    });
    let promoted = 0;
    let failed = 0;
    for (const e of enrollments) {
      try {
        await this.prisma.student_enrollments.update({
          where: { id: e.id },
          data: { status: 'completed', promoted_to: undefined },
        });
        const newEnrollment = await this.prisma.student_enrollments.create({
          data: {
            student_id: e.student_id,
            class_section_id: toClassSectionId,
            grade_level_id: toGradeLevelId,
            academic_year_id: academicYearId,
            tenant_id: e.tenant_id,
            enrollment_date: new Date(),
            status: 'enrolled',
          },
        });
        // Update old enrollment with promoted_to reference
        await this.prisma.student_enrollments.update({
          where: { id: e.id },
          data: { promoted_to: newEnrollment.id },
        });
        promoted++;
      } catch {
        failed++;
      }
    }
    return { promoted, failed };
  }

  async batchPromote(
    enrollmentIds: string[],
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    const results: {
      enrollmentId: string;
      success: boolean;
      newEnrollmentId?: string;
      error?: string;
    }[] = [];
    for (const id of enrollmentIds) {
      try {
        const existing = await this.prisma.student_enrollments.findUnique({
          where: { id },
        });
        if (!existing) {
          results.push({
            enrollmentId: id,
            success: false,
            error: 'Not found',
          });
          continue;
        }
        const newEnrollment = await this.prisma.student_enrollments.create({
          data: {
            student_id: existing.student_id,
            class_section_id: toClassSectionId,
            grade_level_id: toGradeLevelId,
            academic_year_id: academicYearId,
            tenant_id: existing.tenant_id,
            enrollment_date: new Date(),
            status: 'enrolled',
          },
        });
        await this.prisma.student_enrollments.update({
          where: { id },
          data: { status: 'completed', promoted_to: newEnrollment.id },
        });
        results.push({
          enrollmentId: id,
          success: true,
          newEnrollmentId: newEnrollment.id,
        });
      } catch (err) {
        results.push({
          enrollmentId: id,
          success: false,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }
    return results;
  }

  async batchWithdraw(enrollmentIds: string[], reason: string) {
    const results: {
      enrollmentId: string;
      success: boolean;
      error?: string;
    }[] = [];
    for (const id of enrollmentIds) {
      try {
        await this.withdraw(id, reason);
        results.push({ enrollmentId: id, success: true });
      } catch (err) {
        results.push({
          enrollmentId: id,
          success: false,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }
    return results;
  }

  // ============================================
  // STATS
  // ============================================

  async getStats(academicYearId?: string) {
    const where = academicYearId ? { academic_year_id: academicYearId } : {};
    const whereEnrolled = academicYearId
      ? { academic_year_id: academicYearId, status: 'enrolled' }
      : { status: 'enrolled' };
    const whereWithdrawn = academicYearId
      ? { academic_year_id: academicYearId, status: 'withdrawn' }
      : { status: 'withdrawn' };
    const [total, active, withdrawn] = await Promise.all([
      this.prisma.student_enrollments.count({ where }),
      this.prisma.student_enrollments.count({ where: whereEnrolled }),
      this.prisma.student_enrollments.count({ where: whereWithdrawn }),
    ]);
    return { total, active, withdrawn };
  }

  // ============================================
  // CHECK EXISTING
  // ============================================

  async checkExisting(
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
      },
    });
  }
}
