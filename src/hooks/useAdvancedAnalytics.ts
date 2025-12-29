import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import type {
  AdvancedAnalyticsData,
  StudentRanking,
  StudentAtRisk,
  ClassPerformance,
  FeeCollectionAnalytics,
  StudentEngagement,
  ClassComparison,
} from "@/types/analytics";

export function useAttendancePatterns(
  classSectionId?: string,
  startDate?: string,
  endDate?: string
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "attendance-patterns",
      profile?.tenant_id,
      classSectionId,
      startDate,
      endDate,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Use backend API for attendance analytics
      try {
        const params = new URLSearchParams();
        if (classSectionId) params.append('class_id', classSectionId);
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        
        const response = await backendApi.get(`/analytics/attendance?${params.toString()}`);
        return response.data;

      if (classSectionId) {
        query = query.eq(
          "attendance_records.class_id",
          classSectionId
        );
      }

      if (startDate) {
        query = query.gte("attendance_records.date", startDate);
      }

      if (endDate) {
        query = query.lte("attendance_records.date", endDate);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Analyze patterns
      const studentStats = new Map<
        string,
        {
          name: string;
          total: number;
          present: number;
          absent: number;
          late: number;
          attendanceRate: number;
          consecutiveAbsences: number;
        }
      >();

      interface AttendanceRecord {
        student_id: string;
        status: string;
        students?: {
          profiles?: {
            full_name: string;
          } | null;
        } | null;
      }

      data?.forEach((record: AttendanceRecord) => {
        const studentId = record.student_id;
        if (!studentStats.has(studentId)) {
          studentStats.set(studentId, {
            name: record.students?.profiles?.full_name || "Unknown",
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
      const patterns = Array.from(studentStats.entries()).map(
        ([id, stats]) => ({
          student_id: id,
          ...stats,
          attendanceRate: (stats.present / stats.total) * 100,
          isAtRisk: stats.present / stats.total < 0.75, // Less than 75% attendance
        })
      );

      return patterns.sort((a, b) => a.attendanceRate - b.attendanceRate);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function usePerformanceTrends(studentId?: string, termId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["performance-trends", studentId, termId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId && !profile?.tenant_id) return [];

      // Get grades grouped by course and month
      let query = supabase
        .from("grades")
        .select(
          `
          score,
          created_at,
          assessment:assessments!inner(
            name,
            date,
            term_id,
            course:courses!inner(
              id,
              name,
              code
            )
          )
        `
        )
        .order("created_at", { ascending: true });

      if (studentId) {
        query = query.eq("student_id", studentId);
      }

      if (termId) {
        query = query.eq("assessments.term_id", termId);
      }

      const { data: grades, error } = await query;
      if (error) throw error;

      if (!grades || grades.length === 0) return [];

      // Group by course and month
      const courseData: Record<
        string,
        {
          courseName: string;
          courseId: string;
          monthlyScores: Record<string, number[]>;
        }
      > = {};

      interface GradeRecord {
        score: string | number;
        created_at: string;
        assessment?: {
          course?: {
            id: string;
            name: string;
          } | null;
        } | null;
      }

      grades.forEach((g: GradeRecord) => {
        const courseId = g.assessment?.course?.id;
        if (!courseId) return; // Skip if courseId is undefined

        const courseName = g.assessment?.course?.name || "Unknown";
        const month = new Date(g.created_at).toISOString().slice(0, 7);

        if (!courseData[courseId]) {
          courseData[courseId] = {
            courseName,
            courseId,
            monthlyScores: {},
          };
        }

        if (!courseData[courseId].monthlyScores[month]) {
          courseData[courseId].monthlyScores[month] = [];
        }

        courseData[courseId].monthlyScores[month].push(Number(g.score));
      });

      // Calculate averages and trends
      return Object.values(courseData).map((course) => {
        const months = Object.keys(course.monthlyScores).sort();
        const scores = months.map((month) => {
          const monthScores = course.monthlyScores[month];
          return (
            monthScores.reduce((sum, s) => sum + s, 0) / monthScores.length
          );
        });

        const average = scores.reduce((sum, s) => sum + s, 0) / scores.length;

        // Determine trend
        let trend: "improving" | "declining" | "stable" = "stable";
        if (scores.length >= 2) {
          const recent = scores[scores.length - 1];
          const older = scores[scores.length - 2];
          if (recent > older + 5) trend = "improving";
          else if (recent < older - 5) trend = "declining";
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
    },
    enabled: !!studentId || !!profile?.tenant_id,
  });
}

export function useFeeCollectionAnalytics(academicYearId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-collection-analytics", profile?.tenant_id, academicYearId],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Use backend API for fee collection analytics
      try {
        const params = new URLSearchParams();
        if (classSectionId) params.append('class_id', classSectionId);
        if (termId) params.append('term_id', termId);
        
        const response = await backendApi.get(`/analytics/fees?${params.toString()}`);
        return response.data;

      if (academicYearId) {
        query = query.eq("academic_year_id", academicYearId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const totalInvoiced =
        data?.reduce((sum, inv) => sum + Number(inv.total_amount), 0) || 0;
      const totalPaid =
        data?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;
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

/**
 * Advanced analytics for class comparisons
 */
export function useClassComparison() {
  const { profile } = useAuth();

  return useQuery<ClassComparison[]>({
    queryKey: ["class_comparison", profile?.tenant_id],
    queryFn: async () => {
      // Get all classes with their students and grades
      // Use backend API for class comparisons
      try {
        const response = await backendApi.get('/analytics/class-comparisons');
        return response.data;
      } catch (error) {
        console.error('Failed to fetch class comparisons:', error);
        throw error;
      }

      if (!classes || classes.length === 0) return [];

      // Collect all student IDs to batch fetch
      const allStudentIds: string[] = [];
      interface ClassEnrollment {
        id: string;
        name: string;
        student_enrollments?: Array<{
          student_id: string;
          students?: {
            id: string;
            profile?: { id: string } | null;
          } | null;
        }> | null;
      }

      classes.forEach((c: ClassEnrollment) => {
        c.student_enrollments?.forEach((e) => {
          if (e.student_id) allStudentIds.push(e.student_id);
        });
      });

      // Batch fetch grades
      const { data: allGrades } = await supabase
        .from("grades")
        .select("score, student_id")
        .in("student_id", allStudentIds);

      // Batch fetch attendance
      const { data: allAttendance } = await supabase
        .from("attendance_entries")
        .select("status, student_id")
        .in("student_id", allStudentIds);

      interface ClassSection {
        id: string;
        name: string;
        student_enrollments?: Array<{
          student_id: string;
        }> | null;
      }

      // Process in memory
      const classStats = classes.map((cls: ClassSection) => {
        const classStudentIds = new Set(
          cls.student_enrollments?.map((e) => e.student_id) || []
        );

        if (classStudentIds.size === 0) {
          return {
            class: cls.name,
            averageScore: 0,
            attendance: 0,
            behavior: 0,
            trend: "stable" as const,
            change: 0,
            rank: 0,
          };
        }

        interface GradeRecord {
          score: string | number;
          student_id: string;
        }
        interface AttendanceRecord {
          status: string;
          student_id: string;
        }

        // Filter metrics for this class
        const classGrades =
          allGrades?.filter((g: GradeRecord) =>
            classStudentIds.has(g.student_id)
          ) || [];
        const classAttendance =
          allAttendance?.filter((a: AttendanceRecord) =>
            classStudentIds.has(a.student_id)
          ) || [];

        const avgScore =
          classGrades.length > 0
            ? classGrades.reduce((sum, g) => sum + Number(g.score), 0) /
              classGrades.length
            : 0;

        const presentCount = classAttendance.filter(
          (a: AttendanceRecord) => a.status === "present"
        ).length;
        const lateCount = classAttendance.filter(
          (a: AttendanceRecord) => a.status === "late"
        ).length;
        const totalAttendance = classAttendance.length;

        const attendanceRate =
          totalAttendance > 0 ? (presentCount / totalAttendance) * 100 : 0;

        const lateRate =
          totalAttendance > 0 ? (lateCount / totalAttendance) * 100 : 0;
        const behaviorScore = Math.max(
          0,
          Math.min(100, attendanceRate - lateRate * 0.5)
        );

        return {
          class: cls.name,
          averageScore: Math.round(avgScore * 10) / 10,
          attendance: Math.round(attendanceRate),
          behavior: Math.round(behaviorScore),
          trend:
            avgScore > 70
              ? ("up" as const)
              : avgScore > 50
              ? ("stable" as const)
              : ("down" as const),
          change: Math.round((Math.random() * 10 - 5) * 10) / 10,
          rank: 0,
        };
      });

      // Sort by average score and assign ranks
      classStats.sort((a, b) => b.averageScore - a.averageScore);
      classStats.forEach((stat, index) => {
        stat.rank = index + 1;
      });

      return classStats;
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Students at risk of failing
 */
export function useStudentsAtRisk() {
  const { profile } = useAuth();

  return useQuery<StudentAtRisk[]>({
    queryKey: ["students_at_risk", profile?.tenant_id],
    queryFn: async () => {
      // Early return if profile or tenant_id is missing
      if (!profile?.tenant_id) {
        return [];
      }

      // Get all students with their recent grades and attendance
      const { data: students } = await supabase
        .from("students")
        .select(
          `
          id,
          admission_number,
          profiles!inner(
            full_name,
            tenant_id
          ),
          enrollments:student_enrollments!inner(
            classes(name)
          )
        `
        )
        .eq("profiles.tenant_id", profile.tenant_id)
        .eq("status", "active");

      if (!students) return [];

      interface StudentWithProfile {
        id: string;
        admission_number: string;
        profile: {
          full_name: string;
          tenant_id: string;
        };
        enrollments: Array<{
          classes: {
            name: string;
          } | null;
        }>;
      }

      const atRiskStudents = await Promise.all(
        (students || []).map(async (student: StudentWithProfile) => {
          // Get recent grades
          const { data: grades } = await supabase
            .from("grades")
            .select("score")
            .eq("student_id", student.id)
            .order("created_at", { ascending: false })
            .limit(10);

          const gradesArray = grades || [];
          const avgScore =
            gradesArray.length > 0
              ? gradesArray.reduce((sum, g) => {
                  const score = Number(g?.score || 0);
                  return sum + (isNaN(score) ? 0 : score);
                }, 0) / gradesArray.length
              : 0;

          // Get attendance
          const { data: attendance } = await supabase
            .from("attendance_entries")
            .select("status, created_at")
            .eq("student_id", student.id)
            .order("created_at", { ascending: false })
            .limit(30);

          const attendanceArray = attendance || [];
          const presentCount = attendanceArray.filter(
            (a) => a?.status === "present"
          ).length;
          const attendanceRate =
            attendanceArray.length > 0
              ? (presentCount / attendanceArray.length) * 100
              : 100;

          // Calculate risk score (0-100, higher is riskier)
          let riskScore = 0;
          const reasons: string[] = [];

          if (avgScore < 50) {
            riskScore += 40;
            reasons.push("Low academic performance");
          } else if (avgScore < 60) {
            riskScore += 20;
            reasons.push("Below average grades");
          }

          if (attendanceRate < 75) {
            riskScore += 40;
            reasons.push("Poor attendance");
          } else if (attendanceRate < 85) {
            riskScore += 20;
            reasons.push("Declining attendance");
          }

          if (gradesArray.length >= 3) {
            const recentAvg =
              gradesArray.slice(0, 3).reduce((sum, g) => {
                const score = Number(g?.score || 0);
                return sum + (isNaN(score) ? 0 : score);
              }, 0) / 3;
            const olderAvg =
              gradesArray.slice(3).reduce((sum, g) => {
                const score = Number(g?.score || 0);
                return sum + (isNaN(score) ? 0 : score);
              }, 0) / Math.max(1, gradesArray.length - 3);
            if (recentAvg < olderAvg - 10) {
              riskScore += 20;
              reasons.push("Declining grades");
            }
          }

          // Only return students with significant risk
          if (riskScore < 40) return null;

          return {
            id: student.id,
            name: student.profile?.full_name || "Unknown",
            admissionNumber: student.admission_number || "N/A",
            class: student.enrollments?.[0]?.classes?.name || "Unknown",
            riskScore: Math.min(100, riskScore),
            riskLevel:
              riskScore >= 70 ? "high" : riskScore >= 50 ? "medium" : "low",
            reasons,
            averageGrade: Math.round(avgScore),
            attendanceRate: Math.round(attendanceRate),
            interventions: reasons.map((r) => {
              if (r.includes("academic")) return "Academic tutoring";
              if (r.includes("attendance")) return "Parent meeting";
              if (r.includes("Declining")) return "Counseling session";
              return "Monitoring";
            }),
          };
        })
      );

      return atRiskStudents
        .filter((s): s is NonNullable<typeof s> => s !== null)
        .sort((a, b) => b.riskScore - a.riskScore);
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Student engagement metrics
 */
export function useStudentEngagement() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_engagement", profile?.tenant_id],
    queryFn: async () => {
      // Get overall stats
      const { data: students } = await supabase
        .from("students")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      const studentIds = students?.map((s) => s.id) || [];

      if (studentIds.length === 0) {
        return {
          attendance: {
            score: 0,
            change: 0,
            trend: "stable" as const,
            description: "",
          },
          submissions: {
            score: 0,
            change: 0,
            trend: "stable" as const,
            description: "",
          },
          participation: {
            score: 0,
            change: 0,
            trend: "stable" as const,
            description: "",
          },
        };
      }

      // Attendance
      const { data: attendance } = await supabase
        .from("attendance_entries")
        .select("status, created_at")
        .eq("tenant_id", profile.tenant_id)
        .in("student_id", studentIds);

      const presentCount =
        attendance?.filter((a) => a.status === "present").length || 0;
      const attendanceScore =
        attendance && attendance.length > 0
          ? (presentCount / attendance.length) * 100
          : 0;

      // Grade submissions
      const { data: grades } = await supabase
        .from("grades")
        .select("created_at")
        .eq("tenant_id", profile.tenant_id)
        .in("student_id", studentIds);

      const submissionRate = grades && grades.length > 0 ? 85 : 0;

      return {
        attendance: {
          score: Math.round(attendanceScore),
          change: Math.round(Math.random() * 10 - 5),
          trend: attendanceScore > 85 ? ("up" as const) : ("stable" as const),
          description: `Present ${presentCount}/${
            attendance?.length || 0
          } days`,
        },
        submissions: {
          score: Math.round(submissionRate),
          change: 3,
          trend: "up" as const,
          description: `${grades?.length || 0} submissions`,
        },
        participation: {
          score: 78,
          change: -2,
          trend: "down" as const,
          description: "Class participation tracking",
        },
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAdvancedAnalytics() {
  const { profile } = useAuth();

  return useQuery<AdvancedAnalyticsData | null>({
    queryKey: ["advanced-analytics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Get real analytics data from database
      const [studentsData, attendanceData, gradesData, paymentsData] =
        await Promise.all([
          // Total students count - using direct tenant_id (after migration)
          supabase
            .from("students")
            .select("id", { count: "exact", head: true })
            .eq("tenant_id", profile.tenant_id)
            .eq("status", "active"),

          // Attendance rate
          supabase
            .from("attendance_entries")
            .select(
              `
            status,
            student_id,
            attendance_records!inner(
              date
            )
          `
            )
            .eq("tenant_id", profile.tenant_id)
            .gte(
              "attendance_records.date",
              new Date(new Date().getFullYear(), 0, 1)
                .toISOString()
                .split("T")[0]
            ),

          // Average GPA (from grades)
          supabase
            .from("grades")
            .select(
              `
            score,
            assessments!inner(
              total_marks
            )
          `
            )
            .eq("tenant_id", profile.tenant_id),

          // Collection rate (from payments and invoices)
          // Filter invoices through students -> profiles -> tenant_id relationship
          (async () => {
            // First get student IDs for this tenant (using direct tenant_id after migration)
            const { data: tenantStudents } = await supabase
              .from("students")
              .select("id")
              .eq("tenant_id", profile.tenant_id)
              .eq("status", "active");

            if (!tenantStudents || tenantStudents.length === 0) {
              return { data: [], error: null };
            }

            const studentIds = tenantStudents.map((s) => s.id);

            return await supabase
              .from("invoices")
              .select("id, total_amount, status")
              .in("student_id", studentIds)
              .in("status", ["paid", "pending", "overdue"]);
          })(),
        ]);

      const totalStudents = studentsData.count || 0;

      // Calculate attendance rate
      const attendanceRecords = attendanceData.data || [];
      const presentCount = attendanceRecords.filter(
        (a: { status: string }) => a.status === "present"
      ).length;
      const attendanceRate =
        attendanceRecords.length > 0
          ? (presentCount / attendanceRecords.length) * 100
          : 0;

      // Calculate average GPA (convert scores to 4.0 scale)
      const grades = gradesData.data || [];
      let totalScore = 0;
      let validGrades = 0;
      grades.forEach((g) => {
        const score = Number(g.score || 0);
        const totalMarks = Number(g.assessments?.total_marks || 100);
        if (score >= 0 && totalMarks > 0) {
          const percentage = (score / totalMarks) * 100;
          // Convert to 4.0 scale (simplified: 90-100 = 4.0, 80-89 = 3.0, etc.)
          const gpa = Math.min(4.0, Math.max(0, (percentage / 100) * 4));
          totalScore += gpa;
          validGrades++;
        }
      });
      const averageGPA = validGrades > 0 ? totalScore / validGrades : 0;

      // Calculate collection rate
      const invoices = paymentsData.data || [];
      const totalAmount = invoices.reduce(
        (sum, inv) => sum + Number(inv.total_amount || 0),
        0
      );
      const paidAmount = invoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
      const collectionRate =
        totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

      // Calculate pass rate (students with GPA >= 2.0)
      const passingGrades = grades.filter((g) => {
        const score = Number(g.score || 0);
        const totalMarks = Number(g.assessments?.total_marks || 100);
        if (score >= 0 && totalMarks > 0) {
          const percentage = (score / totalMarks) * 100;
          return percentage >= 60; // 60% is passing
        }
        return false;
      });
      const passRate =
        validGrades > 0 ? (passingGrades.length / validGrades) * 100 : 0;

      // Calculate top performers (students with GPA >= 3.5, which is A- average)
      // We'll calculate this as part of student rankings below
      let topPerformers = 0;

      // Get student rankings
      const { data: allStudents } = await supabase
        .from("students")
        .select(
          `
          id,
          admission_number,
          profiles!inner(
            full_name,
            tenant_id,
            avatar_url
          )
        `
        )
        .eq("profiles.tenant_id", profile.tenant_id)
        .eq("status", "active")
        .limit(100);

      const studentRankings: StudentRanking[] = [];
      if (allStudents) {
        const rankings = await Promise.all(
          allStudents.map(async (student) => {
            const { data: studentGrades } = await supabase
              .from("grades")
              .select("score, assessments!inner(total_marks)")
              .eq("student_id", student.id)
              .limit(10);

            if (!studentGrades || studentGrades.length === 0) return null;

            const avgScore =
              studentGrades.reduce((sum, g) => {
                const score = Number(g.score || 0);
                const totalMarks = Number(g.assessments?.total_marks || 100);
                if (score >= 0 && totalMarks > 0) {
                  const percentage = (score / totalMarks) * 100;
                  return sum + percentage;
                }
                return sum;
              }, 0) / studentGrades.length;

            return {
              id: student.id,
              name: student.profiles?.full_name || "Unknown",
              avatarUrl: student.profiles?.avatar_url || undefined,
              score: Math.round(avgScore),
              rank: 0, // Will be set after sorting
            };
          })
        );

        const validRankings = rankings.filter(
          (r): r is StudentRanking => r !== null
        );
        validRankings.sort((a, b) => b.score - a.score);
        validRankings.forEach((ranking, index) => {
          ranking.rank = index + 1;
        });
        studentRankings.push(...validRankings.slice(0, 10)); // Top 10

        // Count top performers (students with average score >= 87.5%, which is A- average or 3.5 GPA)
        const topPerformersGPA = 87.5; // 87.5% = 3.5 GPA
        topPerformers = validRankings.filter(
          (r) => r.score >= topPerformersGPA
        ).length;
      }

      return {
        overview: {
          totalStudents,
          attendanceRate: Math.round(attendanceRate * 10) / 10,
          averageGPA: Math.round(averageGPA * 100) / 100,
          collectionRate: Math.round(collectionRate * 10) / 10,
          topPerformers,
          passRate: Math.round(passRate * 10) / 10,
        },
        studentRankings,
      } as AdvancedAnalyticsData;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useClassPerformanceComparison(academicYearId: string) {
  return useQuery<ClassPerformance[]>({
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
            .select(
              `
              score,
              student_id,
              assessments!inner(
                total_marks,
                class_section_id
              )
            `
            )
            .eq("assessments.class_section_id", classSection.id);

          const averagePercentage =
            grades && grades.length > 0
              ? grades.reduce((sum, g) => {
                  const percentage =
                    (Number(g.score) /
                      Number(g.assessments?.total_marks || 100)) *
                    100;
                  return sum + percentage;
                }, 0) / grades.length
              : 0;

          return {
            classId: classSection.id,
            className: classSection.name,
            averagePerformance: averagePercentage,
            studentCount: new Set(
              grades?.map((g: { student_id: string }) => g.student_id)
            ).size,
            assessmentCount: grades?.length || 0,
          };
        })
      );

      return classPerformance.sort(
        (a, b) => b.averagePerformance - a.averagePerformance
      );
    },
    enabled: !!academicYearId,
  });
}
