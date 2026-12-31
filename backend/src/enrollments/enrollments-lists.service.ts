import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { enrollmentStatusWhere } from '../students/enrollment-status';
import type { EnrollmentFilters } from './enrollment-filters';
import {
  studentListScopeWhere,
  type StudentListReader,
} from '../common/student-list-scope.helper';
import { studentReadRelation } from '../common/student-relation-scope.helper';
import { type PageWindow, pageWindow } from '../common/dto/page-window.dto';
import {
  CLASS_SECTION_REF_SELECT,
  STUDENT_REF_SELECT,
} from './enrollments-list-selects';
import {
  andNotOwned,
  asEnrolment,
  membershipList,
  splitWindow,
} from './enrollments-lists-membership.helper';
import {
  classRoster,
  classRosterDetailed,
} from './enrollments-class-roster.helper';

// Every list resolves current enrolments by feature 96 FR-016.b: placed
// memberships first, then the stored rows the membership store does not own.
// List-fetch methods extracted from EnrollmentsQueryService for Q-10.
// These five methods return collections (with includes for the
// commonly-needed joins). Ownership checks + counts + checkExisting
// stay on the query service since they're single-row primitives used
// by the mutation services.

@Injectable()
export class EnrollmentsListsService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    reader: StudentListReader,
    filters?: EnrollmentFilters,
  ) {
    const page = Math.max(filters?.page ?? 1, 1);
    // Clamp at the service boundary so list responses can never return
    // unbounded rows, even if a caller bypasses the controller DTO.
    const limit = Math.min(Math.max(filters?.limit ?? 25, 1), 100);
    const scope = await studentListScopeWhere(this.prisma, tenantId, reader);
    const members = await membershipList(this.prisma, {
      tenantId,
      readScope: scope,
      classSectionId: filters?.classSectionId,
      academicYearId: filters?.academicYearId,
      status: filters?.status,
    });
    const where: Prisma.student_enrollmentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...studentReadRelation(tenantId, scope),
      ...andNotOwned(members),
    };
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.academicYearId)
      where.academic_year_id = filters.academicYearId;
    // A caller asking for "enrolled" means currently-enrolled — expand to the
    // transitional set so legacy un-backfilled 'active' rows aren't dropped.
    if (filters?.status) where.status = enrollmentStatusWhere(filters.status);

    const window = splitWindow(members.rows, (page - 1) * limit, limit);
    const [stored, storedTotal] = await Promise.all([
      this.prisma.student_enrollments.findMany({
        where,
        include: {
          students: { select: STUDENT_REF_SELECT },
          class_sections: { select: CLASS_SECTION_REF_SELECT },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: window.skip,
        take: window.take,
      }),
      this.prisma.student_enrollments.count({ where }),
    ]);
    const total = storedTotal + members.rows.length;

    return {
      data: [...window.rows, ...asEnrolment(stored)],
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  /**
   * Plain-array lists: `window` (page/limit, default 100, max 100) is the
   * contract for reading past the first page - see PageWindowQueryDto.
   */
  async findByStudent(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    studentId: string,
    window?: PageWindow,
  ) {
    const pageSlice = pageWindow(window?.page, window?.limit);
    const members = await membershipList(this.prisma, {
      tenantId,
      readScope,
      studentId,
    });
    const slice = splitWindow(members.rows, pageSlice.skip, pageSlice.take);
    const stored = await this.prisma.student_enrollments.findMany({
      where: {
        ...andNotOwned(members),
        deleted_at: null,
        student_id: studentId,
        tenant_id: tenantId,
        ...studentReadRelation(tenantId, readScope),
      },
      include: {
        class_sections: { select: CLASS_SECTION_REF_SELECT },
        academic_years: { select: { id: true, name: true } },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: slice.skip,
      take: slice.take,
    });
    return [...slice.rows, ...asEnrolment(stored)];
  }

  async findByStudentDetailed(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    studentId: string,
    window?: PageWindow,
  ) {
    const pageSlice = pageWindow(window?.page, window?.limit);
    const members = await membershipList(this.prisma, {
      tenantId,
      readScope,
      studentId,
    });
    const slice = splitWindow(members.rows, pageSlice.skip, pageSlice.take);
    const stored = await this.prisma.student_enrollments.findMany({
      where: {
        ...andNotOwned(members),
        deleted_at: null,
        student_id: studentId,
        tenant_id: tenantId,
        ...studentReadRelation(tenantId, readScope),
      },
      include: {
        students: { select: STUDENT_REF_SELECT },
        class_sections: { select: CLASS_SECTION_REF_SELECT },
        academic_years: {
          select: { id: true, name: true, start_date: true, end_date: true },
        },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: slice.skip,
      take: slice.take,
    });
    return [...slice.rows, ...asEnrolment(stored)];
  }

  findByClass(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    classSectionId: string,
    status = 'enrolled',
    window?: PageWindow,
  ) {
    return classRoster(this.prisma, {
      tenantId,
      readScope,
      classSectionId,
      status,
      window,
    });
  }

  findByClassDetailed(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    classSectionId: string,
    status = 'enrolled',
    window?: PageWindow,
  ) {
    return classRosterDetailed(this.prisma, {
      tenantId,
      readScope,
      classSectionId,
      status,
      window,
    });
  }
}
