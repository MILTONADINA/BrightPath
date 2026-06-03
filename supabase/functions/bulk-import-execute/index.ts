// Edge Function: Bulk Import Execute
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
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

interface ImportRequest {
  data: Record<string, unknown>[];
  type: "students" | "staff" | "parents" | "grades" | "fees";
  options?: {
    skip_duplicates?: boolean;
    update_existing?: boolean;
    dry_run?: boolean;
  };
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
      .select("tenant_id, role")
      .eq("id", user.id)
      .single();
    if (!profile?.tenant_id) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: ImportRequest = await req.json();
    const { data, type, options = {} } = body;

    if (!data || !Array.isArray(data) || !type) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const results = {
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      errors: [] as { row: number; error: string }[],
    };

    // Process based on type
    for (let i = 0; i < data.length; i++) {
      const row = data[i];

      try {
        if (options.dry_run) {
          results.created++;
          continue;
        }

        switch (type) {
          case "students":
            await importStudent(supabase, row, profile.tenant_id, options);
            results.created++;
            break;
          case "staff":
            await importStaff(supabase, row, profile.tenant_id, options);
            results.created++;
            break;
          case "parents":
            await importParent(supabase, row, profile.tenant_id, options);
            results.created++;
            break;
          case "grades":
            await importGrade(supabase, row, profile.tenant_id);
            results.created++;
            break;
          case "fees":
            await importFee(supabase, row, profile.tenant_id);
            results.created++;
            break;
        }
      } catch (error) {
        results.failed++;
        console.error(`Import row ${i + 1} failed:`, error);
        results.errors.push({ row: i + 1, error: "Import failed for this row" });
      }
    }

    // Log import
    await supabase
      .from("import_logs")
      .insert({
        tenant_id: profile.tenant_id,
        user_id: user.id,
        type,
        total_rows: data.length,
        created: results.created,
        updated: results.updated,
        failed: results.failed,
        errors: results.errors,
      })
      .catch(() => {});

    return new Response(
      JSON.stringify({
        success: results.failed === 0,
        ...results,
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Import error:", error);
    return new Response(
      JSON.stringify({ error: "Import failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

interface ImportOptions {
  skip_duplicates?: boolean;
  update_existing?: boolean;
  dry_run?: boolean;
}

async function importStudent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  _options: ImportOptions
) {
  const studentData = {
    tenant_id: tenantId,
    first_name: row.first_name,
    last_name: row.last_name,
    admission_number: row.admission_number || generateAdmissionNumber(),
    date_of_birth: row.date_of_birth || null,
    gender: row.gender || null,
    status: "active",
  };

  const { error } = await supabase.from("students").insert(studentData);
  if (error) throw new Error(error.message);
}

async function importStaff(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  _options: ImportOptions
) {
  // Create auth user first
  const { data: authUser, error: authError } =
    await supabase.auth.admin.createUser({
      email: row.email as string,
      password: generateTempPassword(),
      email_confirm: false,
    });

  if (authError) throw new Error(authError.message);

  // Create profile
  await supabase.from("profiles").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    email: row.email,
    first_name: row.first_name,
    last_name: row.last_name,
    role: row.role || "teacher",
    is_active: true,
  });

  // Create staff record
  await supabase.from("staff").insert({
    profile_id: authUser.user.id,
    tenant_id: tenantId,
    employee_id: row.employee_id || null,
    department_id: row.department || null,
  });
}

async function importParent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  _options: ImportOptions
) {
  const { data: authUser, error: authError } =
    await supabase.auth.admin.createUser({
      email: row.email as string,
      password: generateTempPassword(),
      email_confirm: false,
    });

  if (authError) throw new Error(authError.message);

  await supabase.from("profiles").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    email: row.email,
    first_name: row.first_name,
    last_name: row.last_name,
    role: "parent",
    phone: row.phone || null,
    is_active: true,
  });
}

async function importGrade(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string
) {
  await supabase.from("grades").insert({
    tenant_id: tenantId,
    student_id: row.student_id,
    subject_id: row.subject_id,
    exam_id: row.exam_id || null,
    score: row.score,
    grade: row.grade || null,
    remarks: row.remarks || null,
  });
}

async function importFee(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string
) {
  await supabase.from("fee_items").insert({
    tenant_id: tenantId,
    student_id: row.student_id,
    amount: row.amount,
    fee_type: row.fee_type,
    due_date: row.due_date || null,
    description: row.description || null,
    status: "pending",
  });
}

function generateAdmissionNumber(): string {
  return `ADM${Date.now().toString(36).toUpperCase()}`;
}

function generateTempPassword(): string {
  return `Temp${Math.random().toString(36).substring(2, 10)}!`;
}
