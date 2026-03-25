// Edge Function: Bulk Import Validate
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

interface ValidationRequest {
  data: Record<string, unknown>[];
  type: "students" | "staff" | "parents" | "grades" | "fees";
  options?: {
    skip_duplicates?: boolean;
    validate_only?: boolean;
  };
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: unknown;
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

    const body: ValidationRequest = await req.json();
    const { data, type, options = {} } = body;

    if (!data || !Array.isArray(data) || !type) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: data (array), type",
        }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];
    const validRows: number[] = [];

    // Get required fields based on type
    const requiredFields = getRequiredFields(type);
    const validFields = getValidFields(type);

    // Validate each row
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      let rowValid = true;

      // Check required fields
      for (const field of requiredFields) {
        if (
          !row[field] ||
          (typeof row[field] === "string" && row[field].trim() === "")
        ) {
          errors.push({
            row: i + 1,
            field,
            message: `Required field "${field}" is missing or empty`,
          });
          rowValid = false;
        }
      }

      // Validate field formats
      if (row.email && !isValidEmail(row.email as string)) {
        errors.push({
          row: i + 1,
          field: "email",
          message: "Invalid email format",
          value: row.email,
        });
        rowValid = false;
      }

      if (row.phone && !isValidPhone(row.phone as string)) {
        warnings.push({
          row: i + 1,
          field: "phone",
          message: "Phone format may be incorrect",
          value: row.phone,
        });
      }

      if (row.date_of_birth && !isValidDate(row.date_of_birth as string)) {
        errors.push({
          row: i + 1,
          field: "date_of_birth",
          message: "Invalid date format (use YYYY-MM-DD)",
          value: row.date_of_birth,
        });
        rowValid = false;
      }

      // Check for unknown fields
      for (const field of Object.keys(row)) {
        if (!validFields.includes(field)) {
          warnings.push({
            row: i + 1,
            field,
            message: `Unknown field will be ignored`,
          });
        }
      }

      if (rowValid) {
        validRows.push(i);
      }
    }

    // Check for duplicates if importing students/staff
    if ((type === "students" || type === "staff") && !options.skip_duplicates) {
      const emails = data.filter((r) => r.email).map((r) => r.email);
      const duplicateEmails = emails.filter((e, i) => emails.indexOf(e) !== i);

      if (duplicateEmails.length > 0) {
        errors.push({
          row: 0,
          field: "email",
          message: `Duplicate emails found: ${[
            ...new Set(duplicateEmails),
          ].join(", ")}`,
        });
      }
    }

    return new Response(
      JSON.stringify({
        valid: errors.length === 0,
        total_rows: data.length,
        valid_rows: validRows.length,
        error_count: errors.length,
        warning_count: warnings.length,
        errors: errors.slice(0, 50), // Limit to first 50
        warnings: warnings.slice(0, 20),
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Validation error:", error);
    return new Response(
      JSON.stringify({ error: "Validation failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

function getRequiredFields(type: string): string[] {
  const fields: Record<string, string[]> = {
    students: ["first_name", "last_name"],
    staff: ["first_name", "last_name", "email", "role"],
    parents: ["first_name", "last_name", "email"],
    grades: ["student_id", "subject_id", "score"],
    fees: ["student_id", "amount", "fee_type"],
  };
  return fields[type] || [];
}

function getValidFields(type: string): string[] {
  const fields: Record<string, string[]> = {
    students: [
      "first_name",
      "last_name",
      "admission_number",
      "date_of_birth",
      "gender",
      "class_id",
      "email",
      "phone",
      "address",
      "parent_email",
      "parent_phone",
    ],
    staff: [
      "first_name",
      "last_name",
      "email",
      "phone",
      "role",
      "department",
      "employee_id",
      "date_of_birth",
      "gender",
    ],
    parents: [
      "first_name",
      "last_name",
      "email",
      "phone",
      "address",
      "student_admission_number",
    ],
    grades: [
      "student_id",
      "subject_id",
      "exam_id",
      "score",
      "grade",
      "remarks",
    ],
    fees: ["student_id", "amount", "fee_type", "due_date", "description"],
  };
  return fields[type] || [];
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  return /^[\d\s+()-]{7,20}$/.test(phone);
}

function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(new Date(date).getTime());
}
