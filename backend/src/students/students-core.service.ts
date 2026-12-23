import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { STUDENT_DETAIL_SELECT } from './student-detail-select';
import { softDeleteStudentCascade } from './student-soft-delete.helper';
import { transitionStudentStatus } from './student-status-transition.helper';
import {
  listStudentsPage,
  StudentsListFilters,
} from './students-list-page.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  listReaderOf,
  narrowToNamedSchool,
  studentListScopeWhere,
  type StudentListCaller,
} from '../common/student-list-scope.helper';
import {
  requireProfileTenantId,
  studentCount,
  studentStats,
} from './students-aggregates.helper';
import type { Prisma } from '@prisma/client';
import type { UpdateStudentDto } from './dto/update-student.dto';
import {
  NO_STUDENT_ORGANIZATION_SCOPE,
  updateActiveStudentAtomically,
} from './student-atomic-update.helper';

/** A caller of the student reads: the list caller plus the tenant its request authenticated in (required). */
export type StudentsReadCaller = StudentListCaller & { tenantId: string };

interface FindAllOptions extends StudentsListFilters, StudentsReadCaller {
  userId: string;
  /** One school to list, checked against what the caller reads. */
  schoolId?: string;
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
      organizationScope,
      authorizedRoleRows,
      grantedSchoolIds,
      schoolId,
      ...filters
    } = options;
    const tenantId = await this.listTenantId(userId, options);
    const reader = listReaderOf(userId, {
      organizationScope,
      authorizedRoleRows,
      grantedSchoolIds,
    });
    const scope = await studentListScopeWhere(this.prisma, tenantId, reader);
    const readScope = schoolId
      ? narrowToNamedSchool(reader, scope, schoolId)
      : scope;
    return listStudentsPage(this.prisma, tenantId, filters, readScope);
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
    requestTenantId: string,
  ) {
    const tenantId = await this.matchedTenantId(userId, requestTenantId);
    const student = await this.prisma.students.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null, ...readScope },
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
    requestTenantId: string,
  ) {
    const student = await this.findOne(id, userId, readScope, requestTenantId);
    return transitionStudentStatus(this.prisma, student, status, userId);
  }

  async remove(
    id: string,
    userId: string,
    readScope: Prisma.studentsWhereInput,
    requestTenantId: string,
  ) {
    const student = await this.findOne(id, userId, readScope, requestTenantId);
    // Cascade the soft-delete to enrollments so the student leaves rosters /
    // attendance / active counts (they filter enrollment deleted_at).
    return softDeleteStudentCascade(this.prisma, id, student.tenant_id, userId);
  }

  /**
   * The tenant a list runs in: the profile's, which must be the tenant the
   * request authenticated in (the one its role rows were resolved in).
   */
  private listTenantId(userId: string, caller: StudentsReadCaller) {
    return this.matchedTenantId(userId, caller.tenantId);
  }

  /** Every read/write path compares the profile tenant with the request's. */
  private async matchedTenantId(userId: string, requestTenantId: string) {
    const tenantId = await requireProfileTenantId(this.prisma, userId);
    if (requestTenantId !== tenantId)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );
    return tenantId;
  }

  /** INV-TENANCY-013: counts cover only the caller's schools and learners. */
  async getStats(userId: string, caller: StudentsReadCaller) {
    const tenantId = await this.listTenantId(userId, caller);
    return studentStats(
      this.prisma,
      tenantId,
      await studentListScopeWhere(
        this.prisma,
        tenantId,
        listReaderOf(userId, caller),
      ),
    );
  }

  async countStudents(
    userId: string,
    caller: StudentsReadCaller,
    enrollmentStatus?: string,
  ) {
    const tenantId = await this.listTenantId(userId, caller);
    return studentCount(
      this.prisma,
      tenantId,
      await studentListScopeWhere(
        this.prisma,
        tenantId,
        listReaderOf(userId, caller),
      ),
      enrollmentStatus,
    );
  }
}
