import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

@Injectable()
export class StudentsProfileService {
  constructor(private prisma: PrismaService) {}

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

    return this.prisma.counseling_sessions.findMany({
      where,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
        staff: {
          select: { users: { select: { first_name: true, last_name: true } } },
        },
      },
      orderBy: { session_date: 'desc' },
      take: 100,
    });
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

    return this.prisma.counseling_sessions.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
      } as Prisma.counseling_sessionsUncheckedCreateInput,
    });
  }

  async getCoursesCount(studentId: string, tenantId: string) {
    const where: Prisma.student_enrollmentsWhereInput = {
      student_id: studentId,
      status: 'active',
      tenant_id: tenantId,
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

  async getByProfile(profileId: string, tenantId: string) {
    return this.prisma.students.findFirst({
      where: { profile_id: profileId, deleted_at: null, tenant_id: tenantId },
      include: {
        student_enrollments: {
          where: { status: 'active' },
          include: {
            class_sections: { include: { classes: true, grade_levels: true } },
          },
        },
      },
    });
  }

  async getByProfileWithEnrollments(profileId: string, tenantId: string) {
    return this.prisma.students.findFirst({
      where: { profile_id: profileId, deleted_at: null, tenant_id: tenantId },
      include: {
        student_enrollments: {
          include: {
            class_sections: { include: { classes: true, grade_levels: true } },
            academic_years: true,
          },
        },
      },
    });
  }

  async getStudentIdByProfile(profileId: string, tenantId: string) {
    const student = await this.prisma.students.findFirst({
      where: { profile_id: profileId, deleted_at: null, tenant_id: tenantId },
      select: { id: true },
    });
    return student ? { id: student.id } : null;
  }
}
