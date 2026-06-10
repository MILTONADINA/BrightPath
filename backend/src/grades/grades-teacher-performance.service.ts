import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';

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

    return Promise.all(pairs.map((pair) => this.buildRow(pair, tenantId)));
  }

  private async buildRow(
    pair: {
      class_section_id: string;
      subject_id: string;
      class_sections: { name: string } | null;
      subjects: { name: string } | null;
    },
    tenantId: string,
  ): Promise<TeacherClassPerformance> {
    const gradeWhere = {
      tenant_id: tenantId,
      class_section_id: pair.class_section_id,
      subject_id: pair.subject_id,
      deleted_at: null,
    };

    const [agg, studentCount, passCount, totalGraded] = await Promise.all([
      this.prisma.grades.aggregate({
        where: gradeWhere,
        _avg: { percentage: true },
      }),
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          tenant_id: tenantId,
          class_section_id: pair.class_section_id,
          status: 'enrolled',
        },
      }),
      this.prisma.grades.count({
        where: { ...gradeWhere, percentage: { gte: PASS_PERCENTAGE } },
      }),
      this.prisma.grades.count({ where: gradeWhere }),
    ]);

    const averageScore =
      agg._avg.percentage != null
        ? Math.round(Number(agg._avg.percentage) * 100) / 100
        : 0;
    const passRate =
      totalGraded > 0 ? Math.round((passCount / totalGraded) * 10000) / 100 : 0;

    return {
      classId: pair.class_section_id,
      className: pair.class_sections?.name ?? '',
      subjectName: pair.subjects?.name ?? '',
      averageScore,
      studentCount,
      passRate,
    };
  }
}
