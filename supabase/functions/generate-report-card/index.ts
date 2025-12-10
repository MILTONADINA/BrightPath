// Deno Edge Function for generating PDF report cards
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface GradeBreakdown {
  subject: string;
  score: number;
  grade: string;
  teacher: string;
  remarks?: string;
}

interface ReportCardData {
  student: {
    name: string;
    admission_number: string;
    class_name: string;
    term: string;
  };
  school: {
    name: string;
    logo_url?: string;
    address?: string;
    phone?: string;
    email?: string;
    motto?: string;
  };
  grades: GradeBreakdown[];
  summary: {
    total_score: number;
    average: number;
    position?: number;
    total_students?: number;
    attendance_percentage?: number;
  };
  comments: {
    class_teacher?: string;
    principal?: string;
  };
  term_info: {
    name: string;
    year: string;
    start_date: string;
    end_date: string;
  };
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Create Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Parse request body
    const { studentId, termId } = await req.json();

    if (!studentId || !termId) {
      return new Response(
        JSON.stringify({ error: "Missing studentId or termId" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Fetch student data
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(
        `
        id,
        admission_number,
        profile:profiles(full_name),
        school:schools(
          id,
          name,
          logo_url,
          address,
          phone,
          email,
          motto
        )
      `
      )
      .eq("id", studentId)
      .single();

    if (studentError || !student) {
      return new Response(JSON.stringify({ error: "Student not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch term data
    const { data: term, error: termError } = await supabase
      .from("terms")
      .select("*")
      .eq("id", termId)
      .single();

    if (termError || !term) {
      return new Response(JSON.stringify({ error: "Term not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch student's enrollment and class
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select(
        `
        class_section:class_sections(name)
      `
      )
      .eq("student_id", studentId)
      .eq("status", "active")
      .single();

    // Fetch grades for this term
    const { data: grades, error: gradesError } = await supabase
      .from("grades")
      .select(
        `
        score,
        letter_grade,
        remarks,
        course:courses(name),
        graded_by_profile:profiles(full_name)
      `
      )
      .eq("student_id", studentId)
      .eq("term_id", termId)
      .order("course(name)");

    if (gradesError) {
      console.error("Grades error:", gradesError);
    }

    // Calculate summary
    const gradesList = grades || [];
    const totalScore = gradesList.reduce((sum, g) => sum + (g.score || 0), 0);
    const average = gradesList.length > 0 ? totalScore / gradesList.length : 0;

    // Type definitions for query results
    interface ProfileData {
      full_name?: string;
    }
    interface SchoolData {
      name?: string;
      logo_url?: string;
      address?: string;
      phone?: string;
      email?: string;
      motto?: string;
    }
    interface ClassSectionData {
      name?: string;
    }
    interface CourseData {
      name?: string;
    }
    interface GradedByData {
      full_name?: string;
    }

    // Prepare report card data
    const reportData: ReportCardData = {
      student: {
        name:
          (student.profile as ProfileData | null)?.full_name ||
          "Unknown Student",
        admission_number: student.admission_number || "N/A",
        class_name:
          (enrollment?.class_section as ClassSectionData | null)?.name || "N/A",
        term: term.name,
      },
      school: {
        name: (student.school as SchoolData | null)?.name || "School",
        logo_url: (student.school as SchoolData | null)?.logo_url,
        address: (student.school as SchoolData | null)?.address,
        phone: (student.school as SchoolData | null)?.phone,
        email: (student.school as SchoolData | null)?.email,
        motto: (student.school as SchoolData | null)?.motto,
      },
      grades: gradesList.map((g) => ({
        subject: (g.course as CourseData | null)?.name || "Unknown",
        score: g.score || 0,
        grade: g.letter_grade || "N/A",
        teacher: (g.graded_by_profile as GradedByData | null)?.full_name || "",
        remarks: g.remarks || "",
      })),
      summary: {
        total_score: totalScore,
        average: Math.round(average * 10) / 10,
      },
      comments: {},
      term_info: {
        name: term.name,
        year: term.academic_year || new Date().getFullYear().toString(),
        start_date: term.start_date,
        end_date: term.end_date,
      },
    };

    // Generate HTML report card
    const html = generateReportCardHTML(reportData);

    return new Response(html, {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "text/html" },
    });
  } catch (error) {
    console.error("Error generating report card:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: (error as Error).message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

function generateReportCardHTML(data: ReportCardData): string {
  const gradeColor = (grade: string) => {
    if (["A+", "A", "A-"].includes(grade)) return "#22c55e";
    if (["B+", "B", "B-"].includes(grade)) return "#3b82f6";
    if (["C+", "C", "C-"].includes(grade)) return "#f59e0b";
    if (["D+", "D"].includes(grade)) return "#f97316";
    return "#ef4444";
  };

  const gradesHTML = data.grades
    .map(
      (g, i) => `
      <tr style="background-color: ${i % 2 === 0 ? "#f9fafb" : "#ffffff"}">
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb">${
          g.subject
        }</td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center; font-weight: 600">${
          g.score
        }</td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center">
          <span style="background-color: ${gradeColor(
            g.grade
          )}; color: white; padding: 2px 8px; border-radius: 4px; font-weight: 600">${
        g.grade
      }</span>
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb">${
          g.remarks || "-"
        }</td>
      </tr>
    `
    )
    .join("");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Report Card - ${data.student.name}</title>
  <style>
    @media print {
      body { margin: 0; }
      .no-print { display: none; }
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      color: #1f2937;
    }
    .print-btn {
      background: #3b82f6;
      color: white;
      border: none;
      padding: 10px 20px;
      border-radius: 6px;
      cursor: pointer;
      margin-bottom: 20px;
    }
    .print-btn:hover { background: #2563eb; }
  </style>
</head>
<body>
  <button class="print-btn no-print" onclick="window.print()">🖨️ Print Report Card</button>
  
  <div style="border: 2px solid #1e40af; padding: 30px; border-radius: 8px;">
    <!-- Header -->
    <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #1e40af; padding-bottom: 20px">
      ${
        data.school.logo_url
          ? `<img src="${data.school.logo_url}" alt="School Logo" style="height: 80px; margin-bottom: 10px">`
          : ""
      }
      <h1 style="margin: 0; color: #1e40af; font-size: 24px">${
        data.school.name
      }</h1>
      ${
        data.school.motto
          ? `<p style="margin: 5px 0; font-style: italic; color: #6b7280">${data.school.motto}</p>`
          : ""
      }
      ${
        data.school.address
          ? `<p style="margin: 5px 0; font-size: 14px; color: #6b7280">${data.school.address}</p>`
          : ""
      }
      <h2 style="margin: 15px 0 0; color: #374151; font-size: 18px">STUDENT REPORT CARD</h2>
      <p style="margin: 5px 0; color: #6b7280">${data.term_info.name} - ${
    data.term_info.year
  }</p>
    </div>
    
    <!-- Student Info -->
    <div style="display: flex; justify-content: space-between; margin-bottom: 25px; background: #f3f4f6; padding: 15px; border-radius: 8px">
      <div>
        <p style="margin: 5px 0"><strong>Student Name:</strong> ${
          data.student.name
        }</p>
        <p style="margin: 5px 0"><strong>Admission No:</strong> ${
          data.student.admission_number
        }</p>
      </div>
      <div style="text-align: right">
        <p style="margin: 5px 0"><strong>Class:</strong> ${
          data.student.class_name
        }</p>
        <p style="margin: 5px 0"><strong>Term:</strong> ${data.student.term}</p>
      </div>
    </div>
    
    <!-- Grades Table -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px">
      <thead>
        <tr style="background-color: #1e40af; color: white">
          <th style="padding: 12px; text-align: left">Subject</th>
          <th style="padding: 12px; text-align: center; width: 80px">Score</th>
          <th style="padding: 12px; text-align: center; width: 80px">Grade</th>
          <th style="padding: 12px; text-align: left">Remarks</th>
        </tr>
      </thead>
      <tbody>
        ${
          gradesHTML ||
          '<tr><td colspan="4" style="padding: 20px; text-align: center; color: #6b7280">No grades recorded</td></tr>'
        }
      </tbody>
    </table>
    
    <!-- Summary -->
    <div style="display: flex; gap: 20px; margin-bottom: 25px">
      <div style="flex: 1; background: linear-gradient(135deg, #3b82f6, #1d4ed8); color: white; padding: 20px; border-radius: 8px; text-align: center">
        <p style="margin: 0; font-size: 14px; opacity: 0.9">Total Score</p>
        <p style="margin: 5px 0; font-size: 28px; font-weight: 700">${
          data.summary.total_score
        }</p>
      </div>
      <div style="flex: 1; background: linear-gradient(135deg, #22c55e, #16a34a); color: white; padding: 20px; border-radius: 8px; text-align: center">
        <p style="margin: 0; font-size: 14px; opacity: 0.9">Average</p>
        <p style="margin: 5px 0; font-size: 28px; font-weight: 700">${
          data.summary.average
        }%</p>
      </div>
      ${
        data.summary.position
          ? `
        <div style="flex: 1; background: linear-gradient(135deg, #f59e0b, #d97706); color: white; padding: 20px; border-radius: 8px; text-align: center">
          <p style="margin: 0; font-size: 14px; opacity: 0.9">Position</p>
          <p style="margin: 5px 0; font-size: 28px; font-weight: 700">${
            data.summary.position
          }${
              data.summary.total_students
                ? ` / ${data.summary.total_students}`
                : ""
            }</p>
        </div>
      `
          : ""
      }
    </div>
    
    <!-- Comments Section -->
    <div style="border-top: 1px solid #e5e7eb; padding-top: 20px; margin-bottom: 20px">
      <h3 style="margin: 0 0 15px; color: #374151">Teacher's Comments</h3>
      <div style="background: #f9fafb; padding: 15px; border-radius: 8px; min-height: 60px; border: 1px dashed #d1d5db">
        <p style="margin: 0; color: #6b7280">${
          data.comments.class_teacher || "No comments provided."
        }</p>
      </div>
    </div>
    
    <!-- Signatures -->
    <div style="display: flex; justify-content: space-between; margin-top: 40px">
      <div style="text-align: center">
        <div style="border-top: 1px solid #1f2937; width: 200px; margin-bottom: 8px"></div>
        <p style="margin: 0; font-size: 14px; color: #6b7280">Class Teacher's Signature</p>
      </div>
      <div style="text-align: center">
        <div style="border-top: 1px solid #1f2937; width: 200px; margin-bottom: 8px"></div>
        <p style="margin: 0; font-size: 14px; color: #6b7280">Principal's Signature</p>
      </div>
    </div>
    
    <!-- Footer -->
    <div style="text-align: center; margin-top: 30px; padding-top: 15px; border-top: 1px solid #e5e7eb">
      <p style="margin: 0; font-size: 12px; color: #9ca3af">
        Generated on ${new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
      </p>
    </div>
  </div>
</body>
</html>
  `;
}
