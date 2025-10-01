import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { studentId, termId } = await req.json();

    if (!studentId) {
      throw new Error("Student ID is required");
    }

    console.log("Generating report for student:", studentId, "term:", termId);

    // Fetch student details
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(`
        *,
        profiles:profile_id(full_name, email, date_of_birth),
        enrollments!inner(
          class_sections(name, programs(name, level))
        )
      `)
      .eq("id", studentId)
      .single();

    if (studentError) throw studentError;

    // Fetch grades
    let gradesQuery = supabase
      .from("grades")
      .select(`
        *,
        assessments!inner(
          name,
          assessment_type,
          date,
          total_marks,
          term_id,
          courses(name, code)
        )
      `)
      .eq("student_id", studentId);

    if (termId) {
      gradesQuery = gradesQuery.eq("assessments.term_id", termId);
    }

    const { data: grades, error: gradesError } = await gradesQuery;
    if (gradesError) throw gradesError;

    // Fetch attendance
    const { data: attendance, error: attendanceError } = await supabase
      .from("attendance_records")
      .select(`
        status,
        attendance_sessions!inner(date, session_type)
      `)
      .eq("student_id", studentId);

    if (attendanceError) throw attendanceError;

    // Calculate statistics
    const totalSessions = attendance.length;
    const presentSessions = attendance.filter(a => a.status === "present").length;
    const attendanceRate = totalSessions > 0 ? (presentSessions / totalSessions) * 100 : 0;

    const gradesBySubject = grades.reduce((acc: any, grade: any) => {
      const subject = grade.assessments.courses?.name || "Unknown";
      if (!acc[subject]) {
        acc[subject] = {
          scores: [],
          total: 0,
          count: 0,
        };
      }
      acc[subject].scores.push(Number(grade.score));
      acc[subject].total += Number(grade.score);
      acc[subject].count += 1;
      return acc;
    }, {});

    const subjectAverages = Object.entries(gradesBySubject).map(([subject, data]: [string, any]) => ({
      subject,
      average: (data.total / data.count).toFixed(2),
      scores: data.scores,
    }));

    const overallAverage = grades.length > 0
      ? (grades.reduce((sum: number, g: any) => sum + Number(g.score), 0) / grades.length).toFixed(2)
      : "0.00";

    const report = {
      student: {
        name: student.profiles.full_name,
        admissionNumber: student.admission_number,
        email: student.profiles.email,
        class: student.enrollments[0]?.class_sections?.name,
        program: student.enrollments[0]?.class_sections?.programs?.name,
      },
      attendance: {
        total: totalSessions,
        present: presentSessions,
        rate: attendanceRate.toFixed(2),
      },
      academics: {
        overallAverage,
        subjectPerformance: subjectAverages,
        totalAssessments: grades.length,
      },
      generatedAt: new Date().toISOString(),
    };

    console.log("Report generated successfully");

    return new Response(JSON.stringify({ success: true, report }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating report:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
