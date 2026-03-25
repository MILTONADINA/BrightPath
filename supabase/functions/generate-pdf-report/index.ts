// Edge Function: Generate PDF Report (Generic)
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
  type:
    | "fee_collection"
    | "student_list"
    | "attendance"
    | "grades"
    | "financial";
  filters?: Record<string, unknown>;
  format?: "html" | "pdf";
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    if (!profile?.tenant_id) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: ReportRequest = await req.json();
    const { type, filters = {}, format = "html" } = body;

    let reportData: unknown;
    let reportTitle = "";

    switch (type) {
      case "fee_collection": {
        reportTitle = "Fee Collection Report";
        const { data: fees } = await supabase
          .from("payments")
          .select(
            `
            *,
            invoice:invoices(student:students(first_name, last_name))
          `
          )
          .eq("tenant_id", profile.tenant_id)
          .order("created_at", { ascending: false })
          .limit(100);
        reportData = fees;
        break;
      }

      case "student_list": {
        reportTitle = "Student List Report";
        const { data: students } = await supabase
          .from("students")
          .select("*")
          .eq("tenant_id", profile.tenant_id)
          .order("last_name");
        reportData = students;
        break;
      }

      case "attendance": {
        reportTitle = "Attendance Report";
        const { data: attendance } = await supabase
          .from("attendance")
          .select(
            `
            *,
            student:students(first_name, last_name)
          `
          )
          .eq("tenant_id", profile.tenant_id)
          .order("date", { ascending: false })
          .limit(500);
        reportData = attendance;
        break;
      }

      case "grades": {
        reportTitle = "Grades Report";
        const { data: grades } = await supabase
          .from("grades")
          .select(
            `
            *,
            student:students(first_name, last_name),
            subject:subjects(name)
          `
          )
          .eq("tenant_id", profile.tenant_id)
          .order("created_at", { ascending: false })
          .limit(500);
        reportData = grades;
        break;
      }

      case "financial": {
        reportTitle = "Financial Summary";
        const { data: invoices } = await supabase
          .from("invoices")
          .select("*")
          .eq("tenant_id", profile.tenant_id);

        const totalAmount =
          invoices?.reduce((sum, inv) => sum + (inv.total_amount || 0), 0) || 0;
        const totalPaid =
          invoices?.reduce(
            (sum, inv) =>
              sum + ((inv.total_amount || 0) - (inv.balance_due || 0)),
            0
          ) || 0;

        reportData = {
          total_invoices: invoices?.length || 0,
          total_amount: totalAmount,
          total_paid: totalPaid,
          outstanding: totalAmount - totalPaid,
        };
        break;
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid report type" }), {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        });
    }

    const reportHtml = generateReportHtml(reportTitle, type, reportData);

    return new Response(
      JSON.stringify({
        success: true,
        title: reportTitle,
        reportHtml,
        data: reportData,
        generated_at: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Report generation error:", error);
    return new Response(
      JSON.stringify({ error: "Generation failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

function generateReportHtml(
  title: string,
  type: string,
  data: unknown
): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    h1 { color: #2563eb; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #f8f9fa; }
    .meta { color: #666; font-size: 12px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p class="meta">Generated: ${new Date().toLocaleString()}</p>
  <p>Report Type: ${type}</p>
  <p>Records: ${Array.isArray(data) ? data.length : "N/A"}</p>
  <pre style="background: #f5f5f5; padding: 10px; overflow-x: auto;">
${JSON.stringify(data, null, 2).substring(0, 5000)}
  </pre>
</body>
</html>
  `;
}
