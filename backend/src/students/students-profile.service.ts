import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { buildCounselingSessionData } from './students-profile.helpers';
import { ENROLLED_STATUSES } from './enrollment-status';

/**
 * Caller context used to enforce parent-child linkage on profile reads.
 * The by-profile endpoints are role-gated to ADMIN/TEACHER/PARENT, but the
 * param is profileId (not studentId) so the ParentChildGuard cannot run.
 * Instead the resolved student.id is validated post-fetch for PARENT callers.
 */
export interface CallerContext {
  userId: string;
  roles: string[];
}

@Injectable()
export class StudentsProfileService {
  constructor(private prisma: PrismaService) {}

  /**
   * For PARENT callers, verify the resolved student is one of their children.
   * Staff roles (admin/teacher/principal) short-circuit inside
   * validateParentChildAccess, so this is a no-op for them. Skipped when no
   * caller context is supplied (internal callers) or the student was not found.
   */
  private async enforceParentChildAccess(
    studentId: string | undefined,
    tenantId: string,
    caller?: CallerContext,
  ): Promise<void> {
    if (!caller || !studentId) return;
    await validateParentChildAccess(
      this.prisma,
      caller.userId,
      studentId,
      caller.roles,
      tenantId,
    );
  }

  async getCertificates(studentId: string, tenantId: string) {
    return this.prisma.student_certificates.findMany({
      where: { student_id: studentId, tenant_id: tenantId },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: { issued_date: 'desc' },
      take: 100,
    });
  }

  async getAchievements(studentId: string, tenantId: string) {
    return this.prisma.student_achievements.findMany({
      where: { student_id: studentId, tenant_id: tenantId },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: { achievement_date: 'desc' },
      take: 100,
    });
  }

  async getCounselingSessions(
    tenantId: string,
    studentId?: string,
    counselorId?: string,
  ) {
    const where: Prisma.counseling_sessionsWhereInput = { tenant_id: tenantId };
    if (studentId) where.student_id = studentId;
    if (counselorId) where.counselor_id = counselorId;

    const sessions = await this.prisma.counseling_sessions.findMany({
      where,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
        staff: {
          select: {
            deleted_at: true, // R70: to null-out a soft-deleted counselor below
            users: { select: { first_name: true, last_name: true } },
          },
        },
      },
      orderBy: { session_date: 'desc' },
      take: 100,
    });
    // R70: hide a soft-deleted counselor (no cascade nulls counselor_id).
    return sessions.map((s) => ({ ...s, staff: s.staff?.deleted_at ? null : s.staff }));
  }

  async createCounselingSession(
    data: Omit<Prisma.counseling_sessionsUncheckedCreateInput, 'tenant_id'>,
    userId: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );

    // FK-on-write tenant validation + explicit allowlist (no raw `...data`).
    const createData = await buildCounselingSessionData(
      this.prisma,
      user.tenant_id,
      data,
    );
    return this.prisma.counseling_sessions.create({ data: createData });
  }

  async getCoursesCount(studentId: string, tenantId: string) {
    const where: Prisma.student_enrollmentsWhereInput = {
      student_id: studentId,
      status: { in: ENROLLED_STATUSES },
      tenant_id: tenantId,
      deleted_at: null,
    };
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where,
      include: { class_sections: true },
    });
    if (!enrollment?.class_sections?.id) return { count: 0 };
    const count = await this.prisma.class_subjects.count({
      where: { class_section_id: enrollment.class_section_id },
    });
    return { count };
  }

  async getByProfile(
    profileId: string,
    tenantId: string,
    caller?: CallerContext,
  ) {
    const student = await this.prisma.students.findFirst({
      where: { profile_id: profileId, deleted_at: null, tenant_id: tenantId },
      include: {
        student_enrollments: {
          where: {
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
          },
          include: {
            class_sections: { include: { classes: true, grade_levels: true } },
          },
        },
      },
    });
    await this.enforceParentChildAccess(student?.id, tenantId, caller);
    return student;
  }

  async getByProfileWithEnrollments(
    profileId: string,
    tenantId: string,
    caller?: CallerContext,
  ) {
    const student = await this.prisma.students.findFirst({
      where: { profile_id: profileId, deleted_at: null, tenant_id: tenantId },
      include: {
        student_enrollments: {
          where: { deleted_at: null },
          include: {
            class_sections: { include: { classes: true, grade_levels: true } },
            academic_years: true,
          },
        },
      },
    });
    await this.enforceParentChildAccess(student?.id, tenantId, caller);
    return student;
  }

  async getStudentIdByProfile(
    profileId: string,
    tenantId: string,
    caller?: CallerContext,
  ) {
    const student = await this.prisma.students.findFirst({
      where: { profile_id: profileId, deleted_at: null, tenant_id: tenantId },
      select: { id: true },
    });
    await this.enforceParentChildAccess(student?.id, tenantId, caller);
    return student ? { id: student.id } : null;
  }
}
