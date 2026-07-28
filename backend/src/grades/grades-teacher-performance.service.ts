import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { currentStudentGradeWhere } from './grades-learner-visibility.helper';

export interface TeacherClassPerformance {
  classId: string;
  className: string;
  subjectName: string;
  averageScore: number;
  studentCount: number;
  passRate: number;
}

const PASS_PERCENTAGE = 50;

@Injectable()
export class GradesTeacherPerformanceService {
  constructor(
    private prisma: PrismaService,
    private resolver: GradesTeacherResolverService,
  ) {}

  async getClassPerformance(
    teacherId: string,
    tenantId: string,
  ): Promise<TeacherClassPerformance[]> {
    if (!tenantId) return [];
    const staffId = await this.resolver.resolveStaffId(teacherId, tenantId);
    if (!staffId) return [];

    const pairs = await this.resolver.getTeacherClassSubjects(
      staffId,
      tenantId,
    );
    if (pairs.length === 0) return [];

    // R73-18: batch what was 4 queries PER (class,subject) pair (up to ~800 for
    // a busy teacher) into 3 grouped queries total. The `in`-filtered groupBy is
    // a superset of the real pairs (cross-product), but only the real pairs are
    // read back from the Maps, so extra groups are harmless and each group's
    // aggregate is exact for its own (class_section_id, subject_id).
    const classIds = [...new Set(pairs.map((p) => p.class_section_id))];
    const subjectIds = [...new Set(pairs.map((p) => p.subject_id))];
    const gradeScope = {
      tenant_id: tenantId,
      deleted_at: null,
      class_section_id: { in: classIds },
      subject_id: { in: subjectIds },
      ...currentStudentGradeWhere(),
    };

    const [gradeAgg, passAgg, enrollAgg] = await Promise.all([
      this.prisma.grades.groupBy({
        by: ['class_section_id', 'subject_id'],
        where: gradeScope,
        _avg: { percentage: true },
        _count: { _all: true },
      }),
      this.prisma.grades.groupBy({
        by: ['class_section_id', 'subject_id'],
        where: { ...gradeScope, percentage: { gte: PASS_PERCENTAGE } },
        _count: { _all: true },
      }),
      this.prisma.student_enrollments.groupBy({
        by: ['class_section_id'],
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          status: { in: ENROLLED_STATUSES },
          class_section_id: { in: classIds },
        },
        _count: { _all: true },
      }),
    ]);

    const pairKey = (c: string, s: string) => `${c}__${s}`;
    const aggByPair = new Map(
      gradeAgg.map((g) => [pairKey(g.class_section_id, g.subject_id), g]),
    );
    const passByPair = new Map(
      passAgg.map((g) => [
        pairKey(g.class_section_id, g.subject_id),
        g._count._all,
      ]),
    );
    const studentByClass = new Map(
      enrollAgg.map((e) => [e.class_section_id, e._count._all]),
    );

    return pairs.map((pair) => {
      const agg = aggByPair.get(
        pairKey(pair.class_section_id, pair.subject_id),
      );
      const totalGraded = agg?._count._all ?? 0;
      const passCount =
        passByPair.get(pairKey(pair.class_section_id, pair.subject_id)) ?? 0;
      const avgPct = agg?._avg.percentage;
      const averageScore =
        avgPct != null ? Math.round(Number(avgPct) * 100) / 100 : 0;
      const passRate =
        totalGraded > 0
          ? Math.round((passCount / totalGraded) * 10000) / 100
          : 0;
      return {
        classId: pair.class_section_id,
        className: pair.class_sections?.name ?? '',
        subjectName: pair.subjects?.name ?? '',
        averageScore,
        studentCount: studentByClass.get(pair.class_section_id) ?? 0,
        passRate,
      };
    });
  }
}
