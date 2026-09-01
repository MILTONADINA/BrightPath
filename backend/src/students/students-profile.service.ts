import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { buildCounselingSessionData } from './students-profile.helpers';
import { ENROLLED_STATUSES } from './enrollment-status';
import {
  enforceParentChildAccess,
  CallerContext,
} from './students-profile-access.helper';

export type { CallerContext } from './students-profile-access.helper';

@Injectable()
export class StudentsProfileService {
  constructor(private prisma: PrismaService) {}

  async getCertificates(studentId: string, tenantId: string) {
    return this.prisma.student_certificates.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        students: { is: { tenant_id: tenantId } },
      },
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
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        students: { is: { tenant_id: tenantId } },
      },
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
    const where: Prisma.counseling_sessionsWhereInput = {
      tenant_id: tenantId,
      students: { is: { tenant_id: tenantId } },
      // counselor_id is nullable for unassigned sessions; when present, the
      // staff row must independently belong to this tenant before its name is
      // projected.  This prevents a legacy cross-tenant FK from becoming a
      // staff identity oracle.
      OR: [{ counselor_id: null }, { staff: { is: { tenant_id: tenantId } } }],
    };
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
    return sessions.map((s) => ({
      ...s,
      staff: s.staff?.deleted_at ? null : s.staff,
    }));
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
      where: {
        class_section_id: enrollment.class_section_id,
        tenant_id: tenantId,
        class_sections: { is: { tenant_id: tenantId } },
        subjects: { is: { tenant_id: tenantId } },
      },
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
            tenant_id: tenantId,
            class_sections: {
              is: {
                tenant_id: tenantId,
                classes: { is: { tenant_id: tenantId } },
                grade_levels: { is: { tenant_id: tenantId } },
              },
            },
          },
          include: {
            class_sections: { include: { classes: true, grade_levels: true } },
          },
        },
      },
    });
    await enforceParentChildAccess(this.prisma, student?.id, tenantId, caller);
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
          where: {
            deleted_at: null,
            tenant_id: tenantId,
            class_sections: {
              is: {
                tenant_id: tenantId,
                classes: { is: { tenant_id: tenantId } },
                grade_levels: { is: { tenant_id: tenantId } },
              },
            },
            academic_years: { is: { tenant_id: tenantId } },
          },
          include: {
            class_sections: { include: { classes: true, grade_levels: true } },
            academic_years: true,
          },
        },
      },
    });
    await enforceParentChildAccess(this.prisma, student?.id, tenantId, caller);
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
    await enforceParentChildAccess(this.prisma, student?.id, tenantId, caller);
    return student ? { id: student.id } : null;
  }
}
