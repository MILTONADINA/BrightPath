import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Type definitions for report card data
interface GradeWithAssessment {
  score: number;
  grade?: string | null;
  remarks?: string | null;
  assessments?: {
    name?: string | null;
    total_marks?: number | null;
    courses?: {
      name?: string | null;
    } | null;
  } | null;
}

interface ReportCardData {
  student: {
    full_name: string;
    admission_number: string;
    class: string;
  };
  term: {
    name: string;
    academic_year: string;
  };
  grades: Array<{
    course_name: string;
    score: number;
    total_marks: number;
    grade?: string;
    remarks?: string;
  }>;
  school: {
    name: string;
    address?: string;
  };
}

// Generate HTML report card
function generateReportCardHTML(data: unknown): string {
  // Type guard
  if (typeof data !== 'object' || data === null) {
    throw new Error('Invalid report card data');
  }

  const reportData = data as ReportCardData;
  const { student, term, grades, school } = reportData;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { text-align: center; border-bottom: 3px solid #333; padding-bottom: 20px; }
        .school-name { font-size: 24px; font-weight: bold; color: #2c3e50; }
        .report-title { font-size: 18px; margin-top: 10px; }
        .student-info { margin: 30px 0; }
        .info-row { margin: 8px 0; }
        .label { font-weight: bold; display: inline-block; width: 150px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
        th { background-color: #4F46E5; color: white; }
        .grade-a { background-color: #d4edda; }
        .grade-b { background-color: #fff3cd; }
        .grade-c { background-color: #f8d7da; }
        .footer { margin-top: 40px; }
        .signature { margin-top: 60px; border-top: 1px solid #000; width: 200px; text-align: center; padding-top: 5px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="school-name">${school.name}</div>
        <div>${school.address || ""}</div>
        <div class="report-title">STUDENT REPORT CARD</div>
        <div>${term.name} - ${term.academic_year}</div>
      </div>

      <div class="student-info">
        <div class="info-row"><span class="label">Student Name:</span> ${student.full_name}</div>
        <div class="info-row"><span class="label">Admission Number:</span> ${student.admission_number}</div>
        <div class="info-row"><span class="label">Class:</span> ${student.class}</div>
        <div class="info-row"><span class="label">Term:</span> ${term.name}</div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Subject</th>
            <th>Score</th>
            <th>Grade</th>
            <th>Remarks</th>
          </tr>
        </thead>
        <tbody>
          ${grades.map((g) => `
            <tr class="grade-${g.grade?.toLowerCase().charAt(0) || 'c'}">
              <td>${g.course_name}</td>
              <td>${g.score}/${g.total_marks}</td>
              <td>${g.grade || "N/A"}</td>
              <td>${g.remarks || "-"}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <div class="footer">
        <p><strong>Total Marks:</strong> ${grades.reduce((sum, g) => sum + g.score, 0)} / ${grades.reduce((sum, g) => sum + g.total_marks, 0)}</p>
        <p><strong>Average:</strong> ${(grades.reduce((sum, g) => sum + (g.score / g.total_marks * 100), 0) / grades.length).toFixed(2)}%</p>

        <div style="display: flex; justify-content: space-between; margin-top: 60px;">
          <div class="signature">
            Class Teacher
          </div>
          <div class="signature">
            Principal
          </div>
        </div>
      </div>

      <div style="margin-top: 40px; text-align: center; color: #666; font-size: 12px;">
        Generated on ${new Date().toLocaleDateString()} | Powered by SchoolHub
      </div>
    </body>
    </html>
  `;
}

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

    // Fetch student data
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(`
        *,
        profiles(full_name),
        enrollments(
          class_sections(name, programs(name))
        )
      `)
      .eq("id", studentId)
      .single();

    if (studentError || !student) {
      throw new Error("Student not found");
    }

    // Fetch term data
    const { data: term, error: termError } = await supabase
      .from("terms")
      .select("*, academic_years(name)")
      .eq("id", termId)
      .single();

    if (termError || !term) {
      throw new Error("Term not found");
    }

    // Fetch grades
    const { data: grades, error: gradesError } = await supabase
      .from("grades")
      .select(`
        *,
        assessments(
          name,
          total_marks,
          courses(name)
        )
      `)
      .eq("student_id", studentId)
      .eq("assessments.term_id", termId)
      .eq("assessments.status", "released");

    if (gradesError) {
      throw gradesError;
    }

    // Fetch school data
    const { data: school } = await supabase
      .from("schools")
      .select("*")
      .eq("tenant_id", student.profiles.tenant_id)
      .single();

    // Format data for report card
    const reportData = {
      student: {
        full_name: student.profiles.full_name,
        admission_number: student.admission_number,
        class: student.enrollments[0]?.class_sections?.name || "N/A",
      },
      term: {
        name: term.name,
        academic_year: term.academic_years?.name || "",
      },
      grades: grades?.map((g: GradeWithAssessment) => ({
        course_name: g.assessments?.courses?.name || g.assessments?.name || "Unknown",
        score: g.score,
        total_marks: g.assessments?.total_marks || 100,
        grade: g.grade || undefined,
        remarks: g.remarks || undefined,
      })) || [],
      school: {
        name: school?.name || "School",
        address: school?.address || "",
      },
    };

    // Generate HTML
    const html = generateReportCardHTML(reportData);

    // Log success (production-safe)
    console.log(`Report card generated for student ${studentId}, term ${termId}`);

    // Return HTML (in production, convert to PDF using puppeteer)
    return new Response(html, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/html",
      },
    });
  } catch (error) {
    // Log error (console.error is acceptable in Edge Functions)
    console.error("Error generating report card:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
