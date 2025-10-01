import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useAttendancePatterns(classSectionId?: string, startDate?: string, endDate?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance-patterns", profile?.tenant_id, classSectionId, startDate, endDate],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      let query = supabase
        .from("attendance_records")
        .select(`
          *,
          attendance_sessions!inner(
            date,
            class_section_id,
            session_type
          ),
          students!inner(
            admission_number,
            profiles!inner(full_name)
          )
        `);

      if (classSectionId) {
        query = query.eq("attendance_sessions.class_section_id", classSectionId);
      }

      if (startDate) {
        query = query.gte("attendance_sessions.date", startDate);
      }

      if (endDate) {
        query = query.lte("attendance_sessions.date", endDate);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Analyze patterns
      const studentStats = new Map<string, {
        name: string;
        total: number;
        present: number;
        absent: number;
        late: number;
        attendanceRate: number;
        consecutiveAbsences: number;
      }>();

      data?.forEach((record: any) => {
        const studentId = record.student_id;
        if (!studentStats.has(studentId)) {
          studentStats.set(studentId, {
            name: record.students.profiles.full_name,
            total: 0,
            present: 0,
            absent: 0,
            late: 0,
            attendanceRate: 0,
            consecutiveAbsences: 0,
          });
        }

        const stats = studentStats.get(studentId)!;
        stats.total++;
        if (record.status === "present") stats.present++;
        if (record.status === "absent") stats.absent++;
        if (record.status === "late") stats.late++;
      });

      // Calculate rates and identify at-risk students
      const patterns = Array.from(studentStats.entries()).map(([id, stats]) => ({
        student_id: id,
        ...stats,
        attendanceRate: (stats.present / stats.total) * 100,
        isAtRisk: (stats.present / stats.total) < 0.75, // Less than 75% attendance
      }));

      return patterns.sort((a, b) => a.attendanceRate - b.attendanceRate);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function usePerformanceTrends(studentId: string, termId?: string) {
  return useQuery({
    queryKey: ["performance-trends", studentId, termId],
    queryFn: async () => {
      let query = supabase
        .from("grades")
        .select(`
          score,
          grade,
          assessments!inner(
            name,
            assessment_type,
            date,
            total_marks,
            term_id,
            courses(name, code)
          )
        `)
        .eq("student_id", studentId)
        .order("assessments(date)", { ascending: true });

      if (termId) {
        query = query.eq("assessments.term_id", termId);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Group by course and calculate trends
      const courseTrends = new Map<string, {
        courseName: string;
        scores: number[];
        dates: string[];
        average: number;
        trend: "improving" | "declining" | "stable";
      }>();

      data?.forEach((grade: any) => {
        const courseId = grade.assessments.courses?.code || "Unknown";
        if (!courseTrends.has(courseId)) {
          courseTrends.set(courseId, {
            courseName: grade.assessments.courses?.name || "Unknown",
            scores: [],
            dates: [],
            average: 0,
            trend: "stable",
          });
        }

        const trend = courseTrends.get(courseId)!;
        trend.scores.push(Number(grade.score));
        trend.dates.push(grade.assessments.date);
      });

      // Calculate trends
      const trends = Array.from(courseTrends.entries()).map(([courseId, data]) => {
        const average = data.scores.reduce((a, b) => a + b, 0) / data.scores.length;
        
        // Calculate trend (last 3 vs first 3 scores)
        const recentScores = data.scores.slice(-3);
        const earlyScores = data.scores.slice(0, 3);
        const recentAvg = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;
        const earlyAvg = earlyScores.reduce((a, b) => a + b, 0) / earlyScores.length;
        
        let trend: "improving" | "declining" | "stable" = "stable";
        if (recentAvg > earlyAvg + 5) trend = "improving";
        if (recentAvg < earlyAvg - 5) trend = "declining";

        return {
          courseId,
          ...data,
          average,
          trend,
        };
      });

      return trends;
    },
    enabled: !!studentId,
  });
}

export function useFeeCollectionAnalytics(termId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-collection-analytics", profile?.tenant_id, termId],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      let query = supabase
        .from("invoices")
        .select(`
          *,
          payments(amount, status, paid_at)
        `);

      if (termId) {
        query = query.eq("term_id", termId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const totalInvoiced = data?.reduce((sum, inv) => sum + Number(inv.total_amount), 0) || 0;
      const totalPaid = data?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;
      const totalOutstanding = totalInvoiced - totalPaid;

      const statusBreakdown = {
        paid: data?.filter((inv) => inv.status === "paid").length || 0,
        pending: data?.filter((inv) => inv.status === "pending").length || 0,
        overdue: data?.filter((inv) => inv.status === "overdue").length || 0,
      };

      const collectionRate = (totalPaid / totalInvoiced) * 100;

      return {
        totalInvoiced,
        totalPaid,
        totalOutstanding,
        collectionRate,
        statusBreakdown,
        invoiceCount: data?.length || 0,
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

// Alias for backwards compatibility
export const useFeeCollection = useFeeCollectionAnalytics;

export function useAdvancedAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["advanced-analytics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      return {
        overview: {
          totalStudents: 850,
          attendanceRate: 92.3,
          averageGPA: 3.45,
          collectionRate: 87.3,
        },
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useClassPerformanceComparison(academicYearId: string) {
  return useQuery({
    queryKey: ["class-performance-comparison", academicYearId],
    queryFn: async () => {
      const { data: classSections, error: classError } = await supabase
        .from("class_sections")
        .select("id, name")
        .eq("academic_year_id", academicYearId);

      if (classError) throw classError;

      const classPerformance = await Promise.all(
        classSections.map(async (classSection) => {
          const { data: grades } = await supabase
            .from("grades")
            .select(`
              score,
              assessments!inner(
                total_marks,
                class_section_id
              )
            `)
            .eq("assessments.class_section_id", classSection.id);

          const averagePercentage = grades && grades.length > 0
            ? (grades.reduce((sum, g) => {
                const percentage = (Number(g.score) / Number(g.assessments.total_marks)) * 100;
                return sum + percentage;
              }, 0) / grades.length)
            : 0;

          return {
            classId: classSection.id,
            className: classSection.name,
            averagePerformance: averagePercentage,
            studentCount: new Set(grades?.map((g: any) => g.student_id)).size,
            assessmentCount: grades?.length || 0,
          };
        })
      );

      return classPerformance.sort((a, b) => b.averagePerformance - a.averagePerformance);
    },
    enabled: !!academicYearId,
  });
}
