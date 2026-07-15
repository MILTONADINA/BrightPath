import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ENROLLED_STATUSES } from './enrollment-status';
import { STUDENTS_LIST_SELECT } from './students-list-select';
import { STUDENT_GUARDIANS_DETAIL_INCLUDE } from './student-guardians-detail-include';
import { softDeleteStudentCascade } from './student-soft-delete.helper';

interface FindAllOptions {
  userId: string;
  search?: string;
  status?: string;
  classId?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class StudentsCoreService {
  constructor(private prisma: PrismaService) {}

  async findAll(options?: FindAllOptions) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: options?.userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );

    const { search, status, classId, page = 1, limit = 20 } = options || {};
    const where: Prisma.studentsWhereInput = {
      tenant_id: user.tenant_id,
      deleted_at: null,
    };

    if (search) {
      where.OR = [
        { first_name: { contains: search, mode: 'insensitive' } },
        { last_name: { contains: search, mode: 'insensitive' } },
        { admission_number: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (status) where.current_status = status;
    if (classId) {
      where.student_enrollments = {
        some: {
          class_sections: { class_id: classId },
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
        },
      };
    }

    const [students, total] = await Promise.all([
      this.prisma.students.findMany({
        where,
        // PII clamp (HIGH): the student LIST renders only id / admission_number /
        // name / status + the enrolled class name + a primary-guardian display
        // line (name + primary phone). A bare `students` row (or
        // `guardians: true`) leaked national_id / date_of_birth / notes /
        // special_needs / guardian_email|phone to every ADMIN/TEACHER/FINANCE/
        // NURSE/COUNSELOR/PRINCIPAL list reader. Project ONLY list columns; the
        // wider bio-data stays on the access-controlled detail (findOne) path.
        select: STUDENTS_LIST_SELECT,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ admission_number: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.students.count({ where }),
    ]);

    return {
      data: students,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async findOne(id: string, userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );

    const student = await this.prisma.students.findFirst({
      where: { id, tenant_id: user.tenant_id, deleted_at: null },
      include: {
        // Medical PII deliberately excluded — see findAll: served only via the
        // access-controlled /medical-records endpoints, decrypted there.
        // Guardian PII clamp (HIGH): see STUDENT_GUARDIANS_DETAIL_INCLUDE — a
        // bare `guardians: true` leaked national_id/address/etc to TEACHER/PARENT.
        student_guardians: STUDENT_GUARDIANS_DETAIL_INCLUDE,
        student_enrollments: {
          where: { deleted_at: null },
          include: { class_sections: { include: { classes: true } } },
        },
      },
    });

    if (!student)
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
        { studentId: id },
      );
    return student;
  }

  async update(id: string, data: Prisma.studentsUpdateInput, userId: string) {
    await this.findOne(id, userId);
    return this.prisma.students.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async updateStatus(id: string, status: string, userId: string) {
    await this.findOne(id, userId);
    return this.prisma.students.update({
      where: { id },
      data: { current_status: status, updated_at: new Date() },
    });
  }

  async remove(id: string, userId: string) {
    const student = await this.findOne(id, userId);
    // Cascade the soft-delete to enrollments so the student leaves rosters,
    // attendance eligibility, and active counts (they filter enrollment
    // deleted_at, not students.deleted_at).
    return softDeleteStudentCascade(this.prisma, id, student.tenant_id);
  }

  async getStats(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );

    const base = { tenant_id: user.tenant_id, deleted_at: null };
    const [total, active, suspended, newThisMonth] = await Promise.all([
      this.prisma.students.count({ where: base }),
      this.prisma.students.count({
        where: { ...base, current_status: 'active' },
      }),
      this.prisma.students.count({
        where: { ...base, current_status: 'suspended' },
      }),
      this.prisma.students.count({
        where: {
          ...base,
          created_at: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
    ]);

    return {
      total,
      active,
      suspended,
      newThisMonth,
      inactive: total - active - suspended,
    };
  }

  async countStudents(userId: string, enrollmentStatus?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );
    const count = await this.prisma.students.count({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        ...(enrollmentStatus ? { current_status: enrollmentStatus } : {}),
      },
    });
    return { count };
  }
}
