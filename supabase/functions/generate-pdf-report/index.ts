import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ReportRequest {
  studentId: string;
  termId: string;
  reportType: "term_report" | "transcript" | "progress_report";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { studentId, termId, reportType }: ReportRequest = await req.json();

    if (!studentId) {
      throw new Error("Student ID is required");
    }

    console.log(`Generating ${reportType} for student ${studentId}`);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch student data
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(`
        *,
        profiles!inner(full_name, email)
      `)
      .eq("id", studentId)
      .single();

    if (studentError) throw studentError;

    // Fetch grades for the term
    const { data: grades, error: gradesError } = await supabase
      .from("grades")
      .select(`
        *,
        assessments!inner(
          name,
          total_marks,
          courses!inner(name, code)
        )
      `)
      .eq("student_id", studentId)
      .eq("assessments.term_id", termId);

    if (gradesError) throw gradesError;

    // Fetch attendance data
    const { data: attendance, error: attendanceError } = await supabase
      .from("attendance_records")
      .select(`
        status,
        attendance_sessions!inner(date, session_type)
      `)
      .eq("student_id", studentId);

    if (attendanceError) throw attendanceError;

    // Calculate statistics
    const totalGrades = grades?.length || 0;
    const averageScore = totalGrades > 0
      ? grades!.reduce((sum, g) => sum + Number(g.score), 0) / totalGrades
      : 0;

    const attendanceRate = attendance && attendance.length > 0
      ? (attendance.filter((a) => a.status === "present").length / attendance.length) * 100
      : 0;

    // Generate HTML for PDF
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Student Report - ${student.profiles.full_name}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 40px; }
            .header { text-align: center; margin-bottom: 30px; }
            .student-info { margin-bottom: 20px; }
            .grades-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            .grades-table th, .grades-table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .grades-table th { background-color: #f2f2f2; }
            .summary { margin-top: 30px; padding: 20px; background-color: #f9f9f9; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Student Report Card</h1>
            <p>Academic Term Report</p>
          </div>
          
          <div class="student-info">
            <h2>${student.profiles.full_name}</h2>
            <p>Admission Number: ${student.admission_number}</p>
            <p>Email: ${student.profiles.email}</p>
          </div>

          <h3>Academic Performance</h3>
          <table class="grades-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Assessment</th>
                <th>Score</th>
                <th>Total Marks</th>
                <th>Grade</th>
              </tr>
            </thead>
            <tbody>
              ${grades?.map((g) => `
                <tr>
                  <td>${g.assessments.courses.name}</td>
                  <td>${g.assessments.name}</td>
                  <td>${g.score}</td>
                  <td>${g.assessments.total_marks}</td>
                  <td>${g.grade || "N/A"}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>

          <div class="summary">
            <h3>Summary</h3>
            <p><strong>Average Score:</strong> ${averageScore.toFixed(2)}%</p>
            <p><strong>Attendance Rate:</strong> ${attendanceRate.toFixed(2)}%</p>
            <p><strong>Total Subjects:</strong> ${new Set(grades?.map((g) => g.assessments.courses.code)).size}</p>
          </div>
        </body>
      </html>
    `;

    // In a real implementation, you would use a PDF generation library
    // For now, return the HTML content that can be converted to PDF
    return new Response(
      JSON.stringify({
        success: true,
        htmlContent,
        studentName: student.profiles.full_name,
        averageScore,
        attendanceRate,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error generating PDF report:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});