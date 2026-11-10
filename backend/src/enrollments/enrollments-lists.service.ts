import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  cohortListMeta,
  readListSnapshot,
} from '../common/list-snapshot.helper';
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

// List-fetch methods extracted from EnrollmentsQueryService for Q-10.
// These five methods return collections (with includes for the
// commonly-needed joins). Ownership checks + counts + checkExisting
// stay on the query service since they're single-row primitives used
// by the mutation services.

@Injectable()
export class EnrollmentsListsService {
  constructor(private prisma: PrismaService) {}

  // A "currently enrolled" roster must match BOTH the canonical 'enrolled' and
  // the legacy 'active' value (see enrollment-status.ts) — an exact single
  // literal silently drops rows written by the other path and empties the
  // roster (breaking report-card generation). Explicit non-enrolled statuses
  // ('withdrawn'|'transferred'|'completed') keep their exact filter.
  private statusWhere(status: string): { in: string[] } | string {
    return enrollmentStatusWhere(status);
  }

  async findAll(
    tenantId: string,
    reader: StudentListReader,
    filters?: EnrollmentFilters,
  ) {
    const page = Math.max(filters?.page ?? 1, 1);
    // Clamp at the service boundary so list responses can never return
    // unbounded rows, even if a caller bypasses the controller DTO.
    const limit = Math.min(Math.max(filters?.limit ?? 25, 1), 100);
    const where: Prisma.student_enrollmentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...studentReadRelation(
        tenantId,
        await studentListScopeWhere(this.prisma, tenantId, reader),
      ),
    };
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.academicYearId)
      where.academic_year_id = filters.academicYearId;
    // A caller asking for "enrolled" means currently-enrolled — expand to the
    // transitional set so legacy un-backfilled 'active' rows aren't dropped.
    if (filters?.status) where.status = enrollmentStatusWhere(filters.status);

    // FR-001/FR-002: rows and the cohort count are read in one snapshot; the
    // school predicate is already inside `where` before skip/take/count.
    const { value, as_of } = await readListSnapshot(this.prisma, async (tx) => {
      const [rows, count] = await Promise.all([
        tx.student_enrollments.findMany({
          where,
          include: {
            students: { select: STUDENT_REF_SELECT },
            class_sections: { select: CLASS_SECTION_REF_SELECT },
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.student_enrollments.count({ where }),
      ]);
      return { rows, count };
    });
    const { rows: data, count: total } = value;

    return {
      data,
      meta: cohortListMeta({
        page,
        limit,
        cohortTotal: total,
        pageCount: data.length,
        asOf: as_of,
        scope: {
          tenant_id: tenantId,
          filters: {
            classSectionId: filters?.classSectionId ?? null,
            academicYearId: filters?.academicYearId ?? null,
            status: filters?.status ?? null,
          },
          reader: reader.organizationScope,
        },
      }),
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
    return this.prisma.student_enrollments.findMany({
      where: {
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
      skip: pageSlice.skip,
      take: pageSlice.take,
    });
  }

  async findByStudentDetailed(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    studentId: string,
    window?: PageWindow,
  ) {
    const pageSlice = pageWindow(window?.page, window?.limit);
    return this.prisma.student_enrollments.findMany({
      where: {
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
      skip: pageSlice.skip,
      take: pageSlice.take,
    });
  }

  async findByClass(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    classSectionId: string,
    status = 'enrolled',
    window?: PageWindow,
  ) {
    const pageSlice = pageWindow(window?.page, window?.limit);
    return this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classSectionId,
        status: this.statusWhere(status),
        tenant_id: tenantId,
        ...studentReadRelation(tenantId, readScope),
      },
      include: { students: { select: STUDENT_REF_SELECT } },
      orderBy: [{ students: { last_name: 'asc' } }, { id: 'asc' }],
      skip: pageSlice.skip,
      take: pageSlice.take,
    });
  }

  async findByClassDetailed(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    classSectionId: string,
    status = 'enrolled',
    window?: PageWindow,
  ) {
    const pageSlice = pageWindow(window?.page, window?.limit);
    return this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classSectionId,
        status: this.statusWhere(status),
        tenant_id: tenantId,
        ...studentReadRelation(tenantId, readScope),
      },
      include: {
        students: {
          select: {
            ...STUDENT_REF_SELECT,
            profiles: { select: { full_name: true } },
          },
        },
        class_sections: { select: CLASS_SECTION_REF_SELECT },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: pageSlice.skip,
      take: pageSlice.take,
    });
  }
}
