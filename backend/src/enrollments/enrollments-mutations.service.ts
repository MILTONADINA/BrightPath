import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EnrollmentsQueryService } from './enrollments-query.service';

@Injectable()
export class EnrollmentsMutationsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private querySvc: EnrollmentsQueryService,
  ) {}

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
      changes: {
        studentId: data.student_id,
        classSectionId: data.class_section_id,
      },
    });
    return enrollment;
  }

  async update(tenantId: string, id: string, updates: { status?: string }) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    return this.prisma.student_enrollments.update({
      where: { id },
      data: { status: updates.status },
    });
  }

  async delete(tenantId: string, id: string) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    return this.prisma.student_enrollments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async withdraw(tenantId: string, id: string, reason: string) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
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
    const existing = await this.querySvc.verifyEnrollmentOwnership(
      id,
      tenantId,
    );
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
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    return this.prisma.student_enrollments.update({
      where: { id },
      data: { status: 'completed', completion_date: new Date() },
    });
  }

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
      await tx.student_enrollments.createMany({
        data: enrollmentData,
        skipDuplicates: true,
      });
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
      return {
        enrolled: created.map((e) => ({ id: e.id })),
        failed: studentIds.filter((id) => !createdStudentIds.has(id)),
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
      where: {
        class_section_id: fromClassSectionId,
        status: 'enrolled',
        tenant_id: tenantId,
      },
      take: 100,
    });
    if (enrollments.length === 0) return { promoted: 0, failed: 0 };
    return this.prisma.$transaction(async (tx) => {
      const oldIds = enrollments.map((e) => e.id);
      await tx.student_enrollments.updateMany({
        where: { id: { in: oldIds } },
        data: { status: 'completed' },
      });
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
      const newEnrollmentMap = new Map(
        newEnrollments.map((ne) => [ne.student_id, ne.id]),
      );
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
      return {
        promoted: newEnrollments.length,
        failed: enrollments.length - newEnrollments.length,
      };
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
      const notFoundIds = enrollmentIds.filter((id) => !existingMap.has(id));
      for (const id of notFoundIds)
        results.push({ enrollmentId: id, success: false, error: 'Not found' });
      const validEnrollments = existingEnrollments;
      if (validEnrollments.length === 0) return results;
      const validIds = validEnrollments.map((e) => e.id);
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
      const newEnrollmentByStudent = new Map(
        newEnrollments.map((ne) => [ne.student_id, ne.id]),
      );
      await tx.student_enrollments.updateMany({
        where: { id: { in: validIds } },
        data: { status: 'completed' },
      });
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

  async batchWithdraw(
    tenantId: string,
    enrollmentIds: string[],
    reason: string,
  ) {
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
}
