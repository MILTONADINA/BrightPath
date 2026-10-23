import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { listCounselingSessions } from './students-counseling-list.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { buildCounselingSessionData } from './students-profile.helpers';
import { ENROLLED_STATUSES } from './enrollment-status';
import type { PageWindow } from '../common/dto/page-window.dto';
import {
  callerStudentScopeWhere,
  enforceParentChildAccess,
  CallerContext,
} from './students-profile-access.helper';
import {
  getStudentAchievements,
  getStudentCertificates,
} from './students-profile-records.helper';

export type { CallerContext } from './students-profile-access.helper';

@Injectable()
export class StudentsProfileService {
  constructor(private prisma: PrismaService) {}

  async getCertificates(studentId: string, tenantId: string) {
    return getStudentCertificates(this.prisma, studentId, tenantId);
  }

  async getAchievements(studentId: string, tenantId: string) {
    return getStudentAchievements(this.prisma, studentId, tenantId);
  }

  getCounselingSessions(
    tenantId: string,
    scope: ActorOrganizationScope,
    studentId?: string,
    counselorId?: string,
    window?: PageWindow,
  ) {
    return listCounselingSessions(
      this.prisma,
      tenantId,
      scope,
      studentId,
      counselorId,
      window,
    );
  }

  async createCounselingSession(
    data: Omit<Prisma.counseling_sessionsUncheckedCreateInput, 'tenant_id'>,
    userId: string,
    scope: ActorOrganizationScope,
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
      scope,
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
      where: {
        profile_id: profileId,
        deleted_at: null,
        tenant_id: tenantId,
        ...callerStudentScopeWhere(caller),
      },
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
    if (
      !(await enforceParentChildAccess(this.prisma, student, tenantId, caller))
    )
      return null;
    return student;
  }

  async getByProfileWithEnrollments(
    profileId: string,
    tenantId: string,
    caller?: CallerContext,
  ) {
    const student = await this.prisma.students.findFirst({
      where: {
        profile_id: profileId,
        deleted_at: null,
        tenant_id: tenantId,
        ...callerStudentScopeWhere(caller),
      },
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
    if (
      !(await enforceParentChildAccess(this.prisma, student, tenantId, caller))
    )
      return null;
    return student;
  }

  async getStudentIdByProfile(
    profileId: string,
    tenantId: string,
    caller?: CallerContext,
  ) {
    const student = await this.prisma.students.findFirst({
      where: {
        profile_id: profileId,
        deleted_at: null,
        tenant_id: tenantId,
        ...callerStudentScopeWhere(caller),
      },
      select: { id: true, organization_id: true },
    });
    if (
      !(await enforceParentChildAccess(this.prisma, student, tenantId, caller))
    )
      return null;
    return student ? { id: student.id } : null;
  }
}
