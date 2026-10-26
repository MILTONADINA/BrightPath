import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { STUDENT_DETAIL_SELECT } from './student-detail-select';
import { softDeleteStudentCascade } from './student-soft-delete.helper';
import { transitionStudentStatus } from './student-status-transition.helper';
import { tenantLocalMonthInstantBounds } from '../common/tenant-timezone.util';
import {
  listStudentsPage,
  StudentsListFilters,
} from './students-list-page.helper';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import type { Prisma } from '@prisma/client';
import type { UpdateStudentDto } from './dto/update-student.dto';
import {
  NO_STUDENT_ORGANIZATION_SCOPE,
  updateActiveStudentAtomically,
} from './student-atomic-update.helper';

interface FindAllOptions extends StudentsListFilters {
  userId: string;
  organizationScope?: ActorOrganizationScope;
}

@Injectable()
export class StudentsCoreService {
  constructor(private prisma: PrismaService) {}

  async findAll(options?: FindAllOptions) {
    if (!options?.userId)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );
    const {
      userId,
      organizationScope = NO_STUDENT_ORGANIZATION_SCOPE,
      ...filters
    } = options;
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );
    return listStudentsPage(
      this.prisma,
      user.tenant_id,
      filters,
      organizationScope,
    );
  }

  /**
   * INV-TENANCY-013: `readScope` is the caller's school predicate (see
   * `studentReadScopeWhere`) and is part of the single query below, so a
   * sibling-school or foreign-tenant id matches nothing and is a 404.
   */
  async findOne(
    id: string,
    userId: string,
    readScope: Prisma.studentsWhereInput,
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

    const student = await this.prisma.students.findFirst({
      where: { id, tenant_id: user.tenant_id, deleted_at: null, ...readScope },
      // Explicit scalar allowlist: medical data belongs behind
      // /medical-records, so legacy students.notes can never escape here.
      select: STUDENT_DETAIL_SELECT,
    });

    if (!student)
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
        { studentId: id },
      );
    return student;
  }

  update(
    id: string,
    data: UpdateStudentDto,
    userId: string,
    organizationScope: ActorOrganizationScope = NO_STUDENT_ORGANIZATION_SCOPE,
  ) {
    return updateActiveStudentAtomically(
      this.prisma,
      id,
      data,
      userId,
      organizationScope,
    );
  }

  // Writes: the row is read with the route's school predicate (INV-TENANCY-013,
  // `studentReadScopeWhere`) in addition to StudentSchoolScopeGuard on the route.
  async updateStatus(
    id: string,
    status: string,
    userId: string,
    readScope: Prisma.studentsWhereInput,
  ) {
    const student = await this.findOne(id, userId, readScope);
    return transitionStudentStatus(this.prisma, student, status);
  }

  async remove(
    id: string,
    userId: string,
    readScope: Prisma.studentsWhereInput,
  ) {
    const student = await this.findOne(id, userId, readScope);
    // Cascade the soft-delete to enrollments so the student leaves rosters /
    // attendance / active counts (they filter enrollment deleted_at).
    return softDeleteStudentCascade(this.prisma, id, student.tenant_id);
  }

  /** INV-TENANCY-013: counts cover only the caller's schools. */
  async getStats(userId: string, scope: ActorOrganizationScope) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );
    const { periodStart } = await tenantLocalMonthInstantBounds(
      this.prisma,
      user.tenant_id,
    );

    const base = {
      tenant_id: user.tenant_id,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(scope),
    };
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
          created_at: { gte: periodStart },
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

  async countStudents(
    userId: string,
    scope: ActorOrganizationScope,
    enrollmentStatus?: string,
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
    const count = await this.prisma.students.count({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(scope),
        ...(enrollmentStatus ? { current_status: enrollmentStatus } : {}),
      },
    });
    return { count };
  }
}
