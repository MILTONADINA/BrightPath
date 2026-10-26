import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  studentListScopeWhere,
  type StudentListReader,
} from '../common/student-list-scope.helper';
import { type PageWindow, pageWindow } from '../common/dto/page-window.dto';
import { enrollmentStatusWhere } from '../students/enrollment-status';
import { studentReadRelation } from '../common/student-relation-scope.helper';

/**
 * StudentEnrollmentsCompatService — backs the portal's legacy flat-array
 * GET /student-enrollments endpoint (used by the fee export dialogs to map a
 * class to its student ids). Returns a plain array, not a paginated envelope.
 */
@Injectable()
export class StudentEnrollmentsCompatService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    reader: StudentListReader,
    filters?: PageWindow & { classSectionId?: string; status?: string },
  ) {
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
    if (filters?.status) where.status = enrollmentStatusWhere(filters.status);

    const pageSlice = pageWindow(filters?.page, filters?.limit);
    return this.prisma.student_enrollments.findMany({
      where,
      // Page window (default 100, max 100): a class larger than one page is
      // read with page=2.. instead of being silently cut off.
      skip: pageSlice.skip,
      take: pageSlice.take,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        student_id: true,
        class_section_id: true,
        academic_year_id: true,
        grade_level_id: true,
        status: true,
        enrollment_date: true,
      },
    });
  }
}
