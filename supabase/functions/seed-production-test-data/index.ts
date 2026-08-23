// Edge Function: Seed Production Test Data (QA only)
// DISABLED: This function must never run in production.
// Re-enable only in local/staging by removing the guard below.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

throw new Error("seed-production-test-data is disabled. Remove this guard to use in development only.");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Only allow in non-production environments
    const environment = Deno.env.get("ENVIRONMENT") || "development";
    if (environment === "production") {
      return new Response(
        JSON.stringify({ error: "Not allowed in production" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json().catch(() => ({}));
    const { type = "basic", tenant_id } = body;

    if (!tenant_id) {
      return new Response(JSON.stringify({ error: "Missing tenant_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results: Record<string, number> = {};

    // Seed students
    const studentData = Array.from({ length: 10 }, (_, i) => ({
      tenant_id,
      first_name: `Student${i + 1}`,
      last_name: `Test`,
      admission_number: `TEST${Date.now()}${i}`,
      status: "active",
    }));

    const { data: students, error: studentsError } = await supabase
      .from("students")
      .insert(studentData)
      .select("id");
    if (studentsError) throw studentsError;
    results.students = students?.length || 0;

    // Seed courses (subjects)
    const courseData = [
      "Mathematics",
      "English",
      "Science",
      "History",
      "Geography",
    ].map((name) => ({
      tenant_id,
      name,
      code: name.substring(0, 3).toUpperCase(),
    }));

    const { data: courses, error: coursesError } = await supabase
      .from("courses")
      .insert(courseData)
      .select("id");
    if (coursesError) throw coursesError;
    results.courses = courses?.length || 0;

    // Seed grades if full type
    if (type === "full" && students?.length && courses?.length) {
      const gradeData = [];
      for (const student of students) {
        for (const course of courses) {
          gradeData.push({
            tenant_id,
            student_id: student.id,
            course_id: course.id,
            score: Math.floor(Math.random() * 40) + 60, // 60-100
            grade: ["A", "B+", "B", "C"][Math.floor(Math.random() * 4)],
          });
        }
      }

      const { data: grades, error: gradesError } = await supabase
        .from("grades")
        .insert(gradeData)
        .select("id");
      if (gradesError) throw gradesError;
      results.grades = grades?.length || 0;
    }

    // Seed invoices if full type
    if (type === "full" && students?.length) {
      const invoiceData = students.map((student, i) => ({
        tenant_id,
        student_id: student.id,
        invoice_number: `INV-TEST-${Date.now()}-${i}`,
        total_amount: Math.floor(Math.random() * 50000) + 10000,
        balance_due: Math.floor(Math.random() * 30000),
        due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
        status: "unpaid",
      }));

      const { data: invoices, error: invoicesError } = await supabase
        .from("invoices")
        .insert(invoiceData)
        .select("id");
      if (invoicesError) throw invoicesError;
      results.invoices = invoices?.length || 0;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Test data seeded",
        results,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Seed data error:", error);
    return new Response(
      JSON.stringify({ error: "Seeding failed" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
