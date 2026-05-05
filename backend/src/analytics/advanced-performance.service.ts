import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdvancedPerformanceService {
  constructor(private prisma: PrismaService) {}

  async getPerformanceTrends(
    userId: string,
    studentId?: string,
    _termId?: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    const whereClause: Record<string, unknown> = { tenant_id: user.tenant_id };
    if (studentId) whereClause.student_id = studentId;

    const grades = await this.prisma.grades.findMany({
      where: whereClause,
      include: { assessments: { include: { courses: true } } },
      orderBy: { created_at: 'asc' },
      take: 100,
    });

    const courseData: Record<
      string,
      {
        courseName: string;
        courseId: string;
        monthlyScores: Record<string, number[]>;
      }
    > = {};

    for (const g of grades) {
      const courseId = g.assessments?.course_id;
      if (!courseId) continue;
      const courseName = g.assessments?.courses?.course_name || 'Unknown';
      const month = g.created_at
        ? new Date(g.created_at).toISOString().slice(0, 7)
        : 'unknown';
      const score = Number(g.marks_obtained) || 0;

      if (!courseData[courseId])
        courseData[courseId] = { courseName, courseId, monthlyScores: {} };
      if (!courseData[courseId].monthlyScores[month])
        courseData[courseId].monthlyScores[month] = [];
      courseData[courseId].monthlyScores[month].push(score);
    }

    return Object.values(courseData).map((course) => {
      const months = Object.keys(course.monthlyScores).sort();
      const scores = months.map((month) => {
        const ms = course.monthlyScores[month];
        return ms.reduce((sum, s) => sum + s, 0) / ms.length;
      });
      const average =
        scores.length > 0
          ? scores.reduce((sum, s) => sum + s, 0) / scores.length
          : 0;
      let trend: 'improving' | 'declining' | 'stable' = 'stable';
      if (scores.length >= 2) {
        const recent = scores[scores.length - 1];
        const older = scores[scores.length - 2];
        if (recent > older + 5) trend = 'improving';
        else if (recent < older - 5) trend = 'declining';
      }
      return {
        courseName: course.courseName,
        courseId: course.courseId,
        average: Math.round(average * 10) / 10,
        dates: months,
        scores: scores.map((s) => Math.round(s * 10) / 10),
        trend,
      };
    });
  }

  async getAdvancedAnalytics(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return null;

    const totalStudents = await this.prisma.students.count({
      where: { tenant_id: user.tenant_id, current_status: 'active' },
    });

    const attendanceRecords = await this.prisma.attendance_entries.findMany({
      where: { tenant_id: user.tenant_id },
      select: { status: true },
      take: 100,
    });
    const presentCount = attendanceRecords.filter(
      (a) => a.status === 'present',
    ).length;
    const attendanceRate =
      attendanceRecords.length > 0
        ? (presentCount / attendanceRecords.length) * 100
        : 0;

    const grades = await this.prisma.grades.findMany({
      where: { tenant_id: user.tenant_id },
      include: { assessments: true },
      take: 500,
    });
    let totalScore = 0;
    let validGrades = 0;
    for (const g of grades) {
      const score = Number(g.marks_obtained) || 0;
      const totalMarks = Number(g.assessments?.max_marks) || 100;
      if (score >= 0 && totalMarks > 0) {
        totalScore += Math.min(
          4.0,
          Math.max(0, (((score / totalMarks) * 100) / 100) * 4),
        );
        validGrades++;
      }
    }
    const averageGPA = validGrades > 0 ? totalScore / validGrades : 0;

    const invoices = await this.prisma.invoices.findMany({
      where: { tenant_id: user.tenant_id },
      select: { total_amount: true, status: true },
      take: 500,
    });
    const totalAmount = invoices.reduce(
      (sum, inv) => sum + (Number(inv.total_amount) || 0),
      0,
    );
    const paidAmount = invoices
      .filter((inv) => inv.status === 'paid')
      .reduce((sum, inv) => sum + (Number(inv.total_amount) || 0), 0);
    const collectionRate =
      totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;
    const passingGrades = grades.filter((g) => {
      const s = Number(g.marks_obtained) || 0;
      const t = Number(g.assessments?.max_marks) || 100;
      return s >= 0 && t > 0 && (s / t) * 100 >= 60;
    });
    const passRate =
      validGrades > 0 ? (passingGrades.length / validGrades) * 100 : 0;

    return {
      overview: {
        totalStudents,
        attendanceRate: Math.round(attendanceRate * 10) / 10,
        averageGPA: Math.round(averageGPA * 100) / 100,
        collectionRate: Math.round(collectionRate * 10) / 10,
        topPerformers: 0,
        passRate: Math.round(passRate * 10) / 10,
      },
      studentRankings: [],
    };
  }

  async getClassPerformanceComparison(userId: string, academicYearId: string) {
    const classSections = await this.prisma.class_sections.findMany({
      where: { academic_year_id: academicYearId },
      select: { id: true, name: true },
      take: 100,
    });
    const sectionIds = classSections.map((cs) => cs.id);

    const allSectionGrades = await this.prisma.grades.findMany({
      where: { assessments: { class_section_id: { in: sectionIds } } },
      include: { assessments: true },
      take: 500,
    });

    const gradesBySection = new Map<string, typeof allSectionGrades>();
    for (const grade of allSectionGrades) {
      const sectionId = grade.assessments?.class_section_id;
      if (!sectionId) continue;
      if (!gradesBySection.has(sectionId)) gradesBySection.set(sectionId, []);
      gradesBySection.get(sectionId)!.push(grade);
    }

    const classPerformance = classSections.map((classSection) => {
      const grades = gradesBySection.get(classSection.id) || [];
      const averagePercentage =
        grades.length > 0
          ? grades.reduce((sum, g) => {
              const score = Number(g.marks_obtained) || 0;
              const totalMarks = Number(g.assessments?.max_marks) || 100;
              return sum + (score / totalMarks) * 100;
            }, 0) / grades.length
          : 0;
      return {
        classId: classSection.id,
        className: classSection.name,
        averagePerformance: averagePercentage,
        studentCount: new Set(grades.map((g) => g.student_id)).size,
        assessmentCount: grades.length,
      };
    });

    return classPerformance.sort(
      (a, b) => b.averagePerformance - a.averagePerformance,
    );
  }
}
