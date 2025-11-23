import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface StudentStats {
  totalAssessments: number;
  averageScore: number;
  averagePercentage: number;
  passRate: number;
  trend: "improving" | "stable" | "declining";
  trendPercentage: number;
  subjectStats: {
    code: string;
    name: string;
    average: number;
    count: number;
    grade: string;
    classAverage?: number;
  }[];
  recentAssessments: {
    id: string;
    name: string;
    score: number;
    totalMarks: number;
    percentage: number;
    grade: string;
    date: string;
    courseName: string;
  }[];
  classComparison?: {
    studentAverage: number;
    classAverage: number;
    position?: number;
    totalStudents?: number;
  };
}

/**
 * Get comprehensive statistics for a student
 */
export function useStudentStats(studentId: string, classId?: string, termId?: string) {
  return useQuery({
    queryKey: ["student-stats", studentId, classId, termId],
    queryFn: async (): Promise<StudentStats> => {
      // Fetch student grades with assessment details
      let gradesQuery = supabase
        .from("grades")
        .select(`
          id,
          score,
          grade,
          submitted_at,
          assessments!inner(
            id,
            name,
            total_marks,
            passing_marks,
            date,
            assessment_type,
            class_section_id,
            term_id,
            courses(name, code)
          )
        `)
        .eq("student_id", studentId)
        .order("submitted_at", { ascending: false });

      if (classId) {
        gradesQuery = gradesQuery.eq("assessments.class_section_id", classId);
      }

      if (termId) {
        gradesQuery = gradesQuery.eq("assessments.term_id", termId);
      }

      const { data: grades, error } = await gradesQuery;

      if (error) throw error;

      if (!grades || grades.length === 0) {
        return {
          totalAssessments: 0,
          averageScore: 0,
          averagePercentage: 0,
          passRate: 0,
          trend: "stable",
          trendPercentage: 0,
          subjectStats: [],
          recentAssessments: [],
        };
      }

      // Calculate overall stats
      const totalAssessments = grades.length;
      const totalScore = grades.reduce((sum, g) => sum + Number(g.score), 0);
      const totalPossible = grades.reduce((sum, g) => sum + Number(g.assessments.total_marks), 0);
      const averageScore = totalScore / totalAssessments;
      const averagePercentage = (totalScore / totalPossible) * 100;

      // Calculate pass rate
      const passingMarks = grades[0]?.assessments?.passing_marks ?? (grades[0]?.assessments?.total_marks ? grades[0].assessments.total_marks * 0.4 : 0);
      const passedCount = grades.filter(
        (grade) => Number(grade.score) >= Number(passingMarks)
      ).length;
      const passRate = (passedCount / totalAssessments) * 100;

      // Calculate trend (comparing first half vs second half)
      const halfPoint = Math.floor(grades.length / 2);
      const recentGrades = grades.slice(0, halfPoint);
      const olderGrades = grades.slice(halfPoint);

      let trend: "improving" | "stable" | "declining" = "stable";
      let trendPercentage = 0;

      if (recentGrades.length > 0 && olderGrades.length > 0) {
        const recentAvg =
          recentGrades.reduce((sum, g) => sum + (Number(g.score) / Number(g.assessments.total_marks)) * 100, 0) /
          recentGrades.length;
        const olderAvg =
          olderGrades.reduce((sum, g) => sum + (Number(g.score) / Number(g.assessments.total_marks)) * 100, 0) /
          olderGrades.length;

        trendPercentage = ((recentAvg - olderAvg) / olderAvg) * 100;

        if (trendPercentage > 5) trend = "improving";
        else if (trendPercentage < -5) trend = "declining";
        else trend = "stable";
      }

      // Group by subject
      const subjectMap = new Map<
        string,
        { code: string; name: string; scores: number[]; totalMarks: number[] }
      >();

      grades.forEach((g) => {
        const code = g.assessments.courses?.code || "UNKNOWN";
        const name = g.assessments.courses?.name || "Unknown";
        if (!subjectMap.has(code)) {
          subjectMap.set(code, { code, name, scores: [], totalMarks: [] });
        }
        const subject = subjectMap.get(code)!;
        subject.scores.push(Number(g.score));
        subject.totalMarks.push(Number(g.assessments.total_marks));
      });

      const subjectStats = Array.from(subjectMap.values()).map((subject) => {
        const totalScore = subject.scores.reduce((sum, s) => sum + s, 0);
        const totalPossible = subject.totalMarks.reduce((sum, t) => sum + t, 0);
        const average = (totalScore / totalPossible) * 100;
        const grade = calculateGrade(average);

        return {
          code: subject.code,
          name: subject.name,
          average: Math.round(average * 10) / 10,
          count: subject.scores.length,
          grade,
        };
      });

      // Recent assessments (top 5)
      const recentAssessments = grades.slice(0, 5).map((g) => {
        const percentage = (Number(g.score) / Number(g.assessments.total_marks)) * 100;
        return {
          id: g.id,
          name: g.assessments.name,
          score: Number(g.score),
          totalMarks: Number(g.assessments.total_marks),
          percentage: Math.round(percentage * 10) / 10,
          grade: g.grade || calculateGrade(percentage),
          date: g.assessments.date || g.submitted_at || '',
          courseName: g.assessments.courses?.name || "Unknown",
        };
      });

      // Fetch class average if classId is provided
      let classComparison;
      if (classId && termId) {
        const { data: classGrades } = await supabase
          .from("grades")
          .select(`
            score,
            student_id,
            assessments!inner(
              total_marks,
              class_section_id,
              term_id
            )
          `)
          .eq("assessments.class_section_id", classId)
          .eq("assessments.term_id", termId);

        if (classGrades && classGrades.length > 0) {
          const classTotalScore = classGrades.reduce((sum, g) => sum + Number(g.score), 0);
          const classTotalPossible = classGrades.reduce((sum, g) => sum + Number(g.assessments.total_marks), 0);
          const classAverage = (classTotalScore / classTotalPossible) * 100;

          // Calculate position
          const studentAverages = new Map<string, { total: number; possible: number }>();
          classGrades.forEach((g) => {
            const sid = g.student_id;
            if (!studentAverages.has(sid)) {
              studentAverages.set(sid, { total: 0, possible: 0 });
            }
            const avg = studentAverages.get(sid)!;
            avg.total += Number(g.score);
            avg.possible += Number(g.assessments.total_marks);
          });

          const averages = Array.from(studentAverages.entries())
            .map(([sid, { total, possible }]) => ({
              studentId: sid,
              percentage: (total / possible) * 100,
            }))
            .sort((a, b) => b.percentage - a.percentage);

          const position = averages.findIndex((a) => a.studentId === studentId) + 1;

          classComparison = {
            studentAverage: averagePercentage,
            classAverage: Math.round(classAverage * 10) / 10,
            position,
            totalStudents: averages.length,
          };
        }
      }

      return {
        totalAssessments,
        averageScore: Math.round(averageScore * 10) / 10,
        averagePercentage: Math.round(averagePercentage * 10) / 10,
        passRate: Math.round(passRate * 10) / 10,
        trend,
        trendPercentage: Math.round(Math.abs(trendPercentage) * 10) / 10,
        subjectStats,
        recentAssessments,
        classComparison,
      };
    },
    enabled: !!studentId,
  });
}

function calculateGrade(percentage: number): string {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "A-";
  if (percentage >= 75) return "B+";
  if (percentage >= 70) return "B";
  if (percentage >= 65) return "B-";
  if (percentage >= 60) return "C+";
  if (percentage >= 55) return "C";
  if (percentage >= 50) return "C-";
  if (percentage >= 45) return "D+";
  if (percentage >= 40) return "D";
  if (percentage >= 35) return "D-";
  return "E";
}
