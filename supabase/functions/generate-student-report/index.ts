// Edge Function: Generate Student Report
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://app.brightpath.school",
  "https://brightpath.school",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

interface ReportRequest {
  studentId: string;
  termId?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const body: ReportRequest = await req.json();
    const { studentId, termId } = body;

    if (!studentId) {
      return new Response(JSON.stringify({ error: "Missing studentId" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get student information
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(
        `
        *,
        profile:profiles(first_name, last_name, email),
        class_sections:enrollments(
          class_section:class_sections(name, grade_level)
        )
      `
      )
      .eq("id", studentId)
      .single();

    if (studentError || !student) {
      return new Response(JSON.stringify({ error: "Student not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get grades for the student
    let gradesQuery = supabase
      .from("grades")
      .select(
        `
        *,
        subject:subjects(name, code),
        exam:exams(name, type, term_id)
      `
      )
      .eq("student_id", studentId);

    if (termId) {
      gradesQuery = gradesQuery.eq("exam.term_id", termId);
    }

    const { data: grades } = await gradesQuery;

    // Get attendance summary
    const { data: attendance } = await supabase
      .from("attendance")
      .select("status, date")
      .eq("student_id", studentId);

    const attendanceSummary = {
      total: attendance?.length || 0,
      present: attendance?.filter((a) => a.status === "present").length || 0,
      absent: attendance?.filter((a) => a.status === "absent").length || 0,
      late: attendance?.filter((a) => a.status === "late").length || 0,
    };

    // Calculate subject averages
    const subjectAverages: Record<
      string,
      { subject: string; average: number; grades: number[] }
    > = {};

    for (const grade of grades || []) {
      const subjectName = grade.subject?.name || "Unknown";
      if (!subjectAverages[subjectName]) {
        subjectAverages[subjectName] = {
          subject: subjectName,
          average: 0,
          grades: [],
        };
      }
      subjectAverages[subjectName].grades.push(grade.score);
    }

    for (const key in subjectAverages) {
      const gradeArr = subjectAverages[key].grades;
      subjectAverages[key].average =
        gradeArr.reduce((a, b) => a + b, 0) / gradeArr.length;
    }

    // Calculate overall average
    const allGrades = grades?.map((g) => g.score) || [];
    const overallAverage =
      allGrades.length > 0
        ? allGrades.reduce((a, b) => a + b, 0) / allGrades.length
        : 0;

    // Get remarks/comments if any
    const { data: remarks } = await supabase
      .from("student_remarks")
      .select("*")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(5);

    const report = {
      student: {
        id: student.id,
        name: `${student.profile?.first_name || ""} ${
          student.profile?.last_name || ""
        }`.trim(),
        admission_number: student.admission_number,
        current_class:
          student.class_sections?.[0]?.class_section?.name || "Not Enrolled",
        grade_level: student.class_sections?.[0]?.class_section?.grade_level,
      },
      period: termId ? { term_id: termId } : { type: "cumulative" },
      academics: {
        overall_average: Math.round(overallAverage * 100) / 100,
        subjects: Object.values(subjectAverages).map((s) => ({
          subject: s.subject,
          average: Math.round(s.average * 100) / 100,
          grade_count: s.grades.length,
        })),
        total_exams: grades?.length || 0,
      },
      attendance: {
        ...attendanceSummary,
        rate:
          attendanceSummary.total > 0
            ? Math.round(
                (attendanceSummary.present / attendanceSummary.total) * 100
              )
            : 0,
      },
      remarks: remarks || [],
      generated_at: new Date().toISOString(),
    };

    return new Response(JSON.stringify({ report }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Generate student report error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate report",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
