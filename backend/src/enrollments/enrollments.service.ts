import { Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

interface EnrollmentFilters {
  classSectionId?: string;
  academicYearId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class EnrollmentsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  // ============================================
  // TENANT OWNERSHIP VERIFICATION
  // ============================================

  private async verifyEnrollmentOwnership(id: string, tenantId: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }
    return enrollment;
  }

  // ============================================
  // FETCH ENROLLMENTS
  // ============================================

  async findAll(tenantId: string, filters?: EnrollmentFilters) {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 25;
    const where: {
      tenant_id: string;
      class_section_id?: string;
      academic_year_id?: string;
      status?: string;
    } = { tenant_id: tenantId };
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.academicYearId)
      where.academic_year_id = filters.academicYearId;
    if (filters?.status) where.status = filters.status;

    const [data, total] = await Promise.all([
      this.prisma.student_enrollments.findMany({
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
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.student_enrollments.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    };
  }

  async findByStudent(tenantId: string, studentId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { student_id: studentId, tenant_id: tenantId },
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
      take: 100,
    });
  }

  async findByStudentDetailed(tenantId: string, studentId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { student_id: studentId, tenant_id: tenantId },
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
      take: 100,
    });
  }

  async findByClass(tenantId: string, classSectionId: string, status = 'enrolled') {
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: classSectionId, status, tenant_id: tenantId },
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
      take: 100,
    });
  }

  async findByClassDetailed(tenantId: string, classSectionId: string, status = 'enrolled') {
    return this.prisma.student_enrollments.findMany({
      where: { class_section_id: classSectionId, status, tenant_id: tenantId },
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
      take: 100,
    });
  }

  async getClassStats(tenantId: string, classSectionId: string) {
    const [total, active, pending, withdrawn] = await Promise.all([
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId, tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId, status: 'enrolled', tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId, status: 'pending', tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.count({
        where: { class_section_id: classSectionId, status: 'withdrawn', tenant_id: tenantId },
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
      where: { class_section_id: classSectionId, status: 'enrolled', tenant_id: tenantId },
    });
  }

  // ============================================
  // CRUD
  // ============================================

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

  async create(data: {
    student_id: string;
    class_section_id: string;
    grade_level_id: string;
    academic_year_id: string;
    tenant_id: string;
    enrollment_date?: string;
  }) {
    const enrollment = await this.prisma.student_enrollments.create({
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

    this.auditService.log({
      tenantId: data.tenant_id,
      userId: 'system',
      action: 'CREATE',
      resourceType: 'Enrollment',
      resourceId: enrollment.id,
      changes: { studentId: data.student_id, classSectionId: data.class_section_id },
    });

    return enrollment;
  }

  async update(tenantId: string, id: string, updates: { status?: string }) {
    await this.verifyEnrollmentOwnership(id, tenantId);
    return this.prisma.student_enrollments.update({
      where: { id },
      data: { status: updates.status },
    });
  }

  async delete(tenantId: string, id: string) {
    await this.verifyEnrollmentOwnership(id, tenantId);
    return this.prisma.student_enrollments.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ============================================
  // WITHDRAWAL / TRANSFER / COMPLETE
  // ============================================

  async withdraw(tenantId: string, id: string, reason: string) {
    await this.verifyEnrollmentOwnership(id, tenantId);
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
    tenantId: string,
    id: string,
    newClassSectionId: string,
    newGradeLevelId?: string,
  ) {
    const existing = await this.verifyEnrollmentOwnership(id, tenantId);
    // Wrap update+create in transaction to ensure atomicity
    return this.prisma.$transaction(async (tx) => {
      await tx.student_enrollments.update({
        where: { id },
        data: {
          status: 'transferred',
          transfer_details: {
            transferred_to: newClassSectionId,
            transferred_at: new Date().toISOString(),
          },
        },
      });
      return tx.student_enrollments.create({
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
    });
  }

  async complete(tenantId: string, id: string) {
    await this.verifyEnrollmentOwnership(id, tenantId);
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
    // Use createMany for batch insert inside a transaction
    return this.prisma.$transaction(async (tx) => {
      const enrollmentData = studentIds.map((studentId) => ({
        student_id: studentId,
        class_section_id: classSectionId,
        grade_level_id: gradeLevelId,
        academic_year_id: academicYearId,
        tenant_id: tenantId,
        enrollment_date: new Date(),
        status: 'enrolled',
      }));

      const batchResult = await tx.student_enrollments.createMany({
        data: enrollmentData,
        skipDuplicates: true,
      });

      // Fetch the created enrollments to return their IDs
      const created = await tx.student_enrollments.findMany({
        where: {
          student_id: { in: studentIds },
          class_section_id: classSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: 'enrolled',
        },
        select: { id: true, student_id: true },
        take: 100,
      });

      const createdStudentIds = new Set(created.map((e) => e.student_id));
      const failed = studentIds.filter((id) => !createdStudentIds.has(id));

      return {
        enrolled: created.map((e) => ({ id: e.id })),
        failed,
      };
    });
  }

  async promote(
    tenantId: string,
    fromClassSectionId: string,
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { class_section_id: fromClassSectionId, status: 'enrolled', tenant_id: tenantId },
      take: 100,
    });

    if (enrollments.length === 0) return { promoted: 0, failed: 0 };

    return this.prisma.$transaction(async (tx) => {
      const oldIds = enrollments.map((e) => e.id);

      // 1. Batch-complete all old enrollments
      await tx.student_enrollments.updateMany({
        where: { id: { in: oldIds } },
        data: { status: 'completed' },
      });

      // 2. Batch-create all new enrollments
      await tx.student_enrollments.createMany({
        data: enrollments.map((e) => ({
          student_id: e.student_id,
          class_section_id: toClassSectionId,
          grade_level_id: toGradeLevelId,
          academic_year_id: academicYearId,
          tenant_id: e.tenant_id,
          enrollment_date: new Date(),
          status: 'enrolled',
        })),
      });

      // 3. Fetch the newly created enrollments to get their IDs
      const newEnrollments = await tx.student_enrollments.findMany({
        where: {
          class_section_id: toClassSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: 'enrolled',
          student_id: { in: enrollments.map((e) => e.student_id) },
        },
        select: { id: true, student_id: true },
        take: 100,
      });

      const newEnrollmentMap = new Map(newEnrollments.map((ne) => [ne.student_id, ne.id]));

      // 4. Batch-update promoted_to on old enrollments
      await Promise.all(
        enrollments.map((e) => {
          const newId = newEnrollmentMap.get(e.student_id);
          if (!newId) return Promise.resolve();
          return tx.student_enrollments.update({
            where: { id: e.id },
            data: { promoted_to: newId },
          });
        }),
      );

      return { promoted: newEnrollments.length, failed: enrollments.length - newEnrollments.length };
    });
  }

  async batchPromote(
    tenantId: string,
    enrollmentIds: string[],
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    if (enrollmentIds.length === 0) return [];

    return this.prisma.$transaction(async (tx) => {
      // 1. Batch-fetch all existing enrollments in one query
      const existingEnrollments = await tx.student_enrollments.findMany({
        where: { id: { in: enrollmentIds }, tenant_id: tenantId },
        take: 100,
      });

      const existingMap = new Map(existingEnrollments.map((e) => [e.id, e]));
      const results: {
        enrollmentId: string;
        success: boolean;
        newEnrollmentId?: string;
        error?: string;
      }[] = [];

      // Identify not-found IDs
      const notFoundIds = enrollmentIds.filter((id) => !existingMap.has(id));
      for (const id of notFoundIds) {
        results.push({ enrollmentId: id, success: false, error: 'Not found' });
      }

      const validEnrollments = existingEnrollments;
      if (validEnrollments.length === 0) return results;

      const validIds = validEnrollments.map((e) => e.id);

      // 2. Batch-create new enrollments
      await tx.student_enrollments.createMany({
        data: validEnrollments.map((e) => ({
          student_id: e.student_id,
          class_section_id: toClassSectionId,
          grade_level_id: toGradeLevelId,
          academic_year_id: academicYearId,
          tenant_id: e.tenant_id,
          enrollment_date: new Date(),
          status: 'enrolled',
        })),
      });

      // 3. Fetch the newly created enrollments to get their IDs
      const newEnrollments = await tx.student_enrollments.findMany({
        where: {
          class_section_id: toClassSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: 'enrolled',
          student_id: { in: validEnrollments.map((e) => e.student_id) },
        },
        select: { id: true, student_id: true },
        take: 100,
      });

      const newEnrollmentByStudent = new Map(newEnrollments.map((ne) => [ne.student_id, ne.id]));

      // 4. Batch-complete old enrollments
      await tx.student_enrollments.updateMany({
        where: { id: { in: validIds } },
        data: { status: 'completed' },
      });

      // 5. Set promoted_to on each old enrollment
      await Promise.all(
        validEnrollments.map((e) => {
          const newId = newEnrollmentByStudent.get(e.student_id);
          if (!newId) return Promise.resolve();
          return tx.student_enrollments.update({
            where: { id: e.id },
            data: { promoted_to: newId },
          });
        }),
      );

      // Build results for valid enrollments
      for (const e of validEnrollments) {
        const newId = newEnrollmentByStudent.get(e.student_id);
        results.push({
          enrollmentId: e.id,
          success: !!newId,
          newEnrollmentId: newId,
          error: newId ? undefined : 'Failed to create new enrollment',
        });
      }

      return results;
    });
  }

  async batchWithdraw(tenantId: string, enrollmentIds: string[], reason: string) {
    const results: {
      enrollmentId: string;
      success: boolean;
      error?: string;
    }[] = [];
    for (const id of enrollmentIds) {
      try {
        await this.withdraw(tenantId, id, reason);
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

  async getStats(tenantId: string, academicYearId?: string) {
    const where = academicYearId
      ? { academic_year_id: academicYearId, tenant_id: tenantId }
      : { tenant_id: tenantId };
    const whereEnrolled = academicYearId
      ? { academic_year_id: academicYearId, status: 'enrolled', tenant_id: tenantId }
      : { status: 'enrolled', tenant_id: tenantId };
    const whereWithdrawn = academicYearId
      ? { academic_year_id: academicYearId, status: 'withdrawn', tenant_id: tenantId }
      : { status: 'withdrawn', tenant_id: tenantId };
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
