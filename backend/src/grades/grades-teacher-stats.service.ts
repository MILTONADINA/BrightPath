import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

export interface TeacherAssessmentStats {
  ungradedSubmissions: number;
  upcomingAssessments: number;
  totalAssessments: number;
  averageClassScore: number | null;
}

@Injectable()
export class GradesTeacherStatsService {
  constructor(
    private prisma: PrismaService,
    private resolver: GradesTeacherResolverService,
  ) {}

  async getAssessmentStats(
    teacherId: string,
    tenantId: string,
  ): Promise<TeacherAssessmentStats> {
    const empty: TeacherAssessmentStats = {
      ungradedSubmissions: 0,
      upcomingAssessments: 0,
      totalAssessments: 0,
      averageClassScore: null,
    };
    if (!tenantId) return empty;
    const staffId = await this.resolver.resolveStaffId(teacherId, tenantId);
    if (!staffId) return empty;

    const pairs = await this.resolver.getTeacherClassSubjects(
      staffId,
      tenantId,
    );
    if (pairs.length === 0) return empty;

    const classIds = [...new Set(pairs.map((p) => p.class_section_id))];
    // Match ONLY the teacher's actual (class_section, subject) pairs. Flattening
    // into two independent IN-lists would match the full class×subject CROSS-
    // PRODUCT, counting assessments/grades for (class, subject) combos taught by
    // OTHER teachers and inflating the totals + polluting the class average.
    const pairOr = pairs.map((p) => ({
      class_section_id: p.class_section_id,
      subject_id: p.subject_id,
    }));
    const now = new Date();

    const [totalAssessments, upcomingAssessments, ungradedSubmissions, agg] =
      await Promise.all([
        this.prisma.assessments.count({
          where: { tenant_id: tenantId, OR: pairOr },
        }),
        this.prisma.assessments.count({
          where: { tenant_id: tenantId, OR: pairOr, due_date: { gte: now } },
        }),
        this.prisma.assignment_submissions.count({
          where: {
            tenant_id: tenantId,
            status: { notIn: ['graded'] },
            students: {
              is: {
                student_enrollments: {
                  some: {
                    class_section_id: { in: classIds },
                    status: { in: ENROLLED_STATUSES },
                    deleted_at: null,
                  },
                },
              },
            },
          },
        }),
        this.prisma.grades.aggregate({
          where: { tenant_id: tenantId, OR: pairOr, deleted_at: null },
          _avg: { percentage: true },
        }),
      ]);

    const averageClassScore =
      agg._avg.percentage != null
        ? Math.round(Number(agg._avg.percentage) * 100) / 100
        : null;

    return {
      ungradedSubmissions,
      upcomingAssessments,
      totalAssessments,
      averageClassScore,
    };
  }
}
