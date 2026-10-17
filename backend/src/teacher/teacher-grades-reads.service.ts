import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { loadTeacherAssignmentStats } from './teacher-grade-refs.guard';
import type { TeacherCaller } from './teacher-caller';
import { teacherAssessmentReadWhere } from './teacher-assessment-read-scope.helper';

/**
 * TeacherGradesReadsService — lightweight grade-adjacent read helpers
 * (CAT listing, assignment stats) split out of TeacherGradesService to keep
 * each service under the backend 200-line limit. These are tenant-scoped reads
 * with no per-class ownership semantics (CATs are listed for the whole tenant;
 * stats are keyed on the caller's own userId).
 */
@Injectable()
export class TeacherGradesReadsService {
  constructor(private prisma: PrismaService) {}

  async getCATs(
    classId: string | undefined,
    termId: string | undefined,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    const authorization = caller
      ? await teacherAssessmentReadWhere(this.prisma, tenantId, caller)
      : null;
    return this.prisma.assessments.findMany({
      where: {
        ...(authorization ? { AND: [authorization] } : { tenant_id: tenantId }),
        type: 'CAT',
        ...(classId ? { class_section_id: classId } : {}),
        ...(termId ? { term_id: termId } : {}),
      },
      take: 100,
    });
  }

  getAssignmentStats(userId: string, tenantId: string) {
    return loadTeacherAssignmentStats(this.prisma, userId, tenantId);
  }
}
