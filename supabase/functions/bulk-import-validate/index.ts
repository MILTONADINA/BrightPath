// Edge Function: Bulk Import Validate
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { normalizeImportEnvelope } from "../_shared/import-contract.ts";
import {
  isMissingImportValue,
  isStrictIsoDate,
} from "../_shared/import-date.ts";

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: unknown;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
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
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Accept the portal envelope { entityType, rows, isDryRun } (legacy
    // { type, data, options } still works) — the old code read body.data/body.type
    // which the portal never sends, so validation 400'd on every request.
    const body = (await req.json()) as Record<string, unknown>;
    const { data, type, options } = normalizeImportEnvelope(body);

    if (!data || !Array.isArray(data) || data.length === 0 || !type) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: rows (array), entityType",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // grades/fees imports are not supported (see bulk-import-execute) — reject
    // them here too so validation does not green-light a path execute rejects.
    if (type === "grades" || type === "fees") {
      return new Response(
        JSON.stringify({
          error: `Import type "${type}" is not supported via bulk import`,
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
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

      if (
        !isMissingImportValue(row.date_of_birth) &&
        !isStrictIsoDate(row.date_of_birth)
      ) {
        errors.push({
          row: i + 1,
          field: "date_of_birth",
          message: "Invalid date format (use YYYY-MM-DD)",
          value: row.date_of_birth,
        });
        rowValid = false;
      }

      if (
        type === "staff" &&
        !isMissingImportValue(row.hire_date) &&
        !isStrictIsoDate(row.hire_date)
      ) {
        errors.push({
          row: i + 1,
          field: "hire_date",
          message: "Invalid date format (use YYYY-MM-DD)",
          value: row.hire_date,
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
          message: `Duplicate emails found: ${
            [
              ...new Set(duplicateEmails),
            ].join(", ")
          }`,
        });
      }
    }

    // Return the camelCase contract the portal expects (BulkImportValidateResult
    // / ValidationResult and the wizard read totalRows/validRows/invalidRows).
    // Emitting snake_case here rendered "undefined valid, undefined errors".
    return new Response(
      JSON.stringify({
        valid: errors.length === 0,
        totalRows: data.length,
        validRows: validRows.length,
        invalidRows: errors.length ? data.length - validRows.length : 0,
        errors: errors.slice(0, 50), // Limit to first 50
        warnings: warnings.slice(0, 20),
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Validation error:", error);
    return new Response(
      JSON.stringify({ error: "Validation failed" }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});

function getRequiredFields(type: string): string[] {
  // Mirror the portal field mapping (importTypes.ts REQUIRED_FIELDS), which
  // emits a single `full_name` rather than first_name/last_name.
  const fields: Record<string, string[]> = {
    // date_of_birth/gender are NOT-NULL on `students` (bulk-import-execute throws
    // when either is blank), so enforce them here — otherwise validation
    // green-lights rows that execute silently rejects.
    students: ["full_name", "admission_number", "date_of_birth", "gender"],
    // importStaff (bulk-import-execute) THROWS on a blank email/date_of_birth/
    // gender/phone before any insert, so enforce all four here — otherwise
    // validation green-lights a staff batch that execute then rejects wholesale.
    staff: ["full_name", "role", "email", "date_of_birth", "gender", "phone"],
    parents: [
      "full_name",
      "email",
      "phone",
      "student_admission_number",
    ],
  };
  return fields[type] || [];
}

function getValidFields(type: string): string[] {
  // Mirror the portal optional fields (importTypes.ts OPTIONAL_FIELDS) plus the
  // template columns, so legitimately-mapped columns are not flagged "unknown".
  const fields: Record<string, string[]> = {
    students: [
      "full_name",
      "first_name",
      "last_name",
      "admission_number",
      "date_of_birth",
      "gender",
      "class_id",
      "email",
      "phone",
      "address",
      "guardian_name",
      "guardian_phone",
      "guardian_email",
      "guardian_relationship",
      "parent_email",
      "parent_phone",
    ],
    staff: [
      "full_name",
      "first_name",
      "last_name",
      "email",
      "phone",
      "role",
      "department",
      "department_name",
      "employee_id",
      "hire_date",
      "date_of_birth",
      "gender",
    ],
    parents: [
      "full_name",
      "first_name",
      "last_name",
      "email",
      "phone",
      "address",
      "student_admission_number",
      "relationship",
    ],
  };
  return fields[type] || [];
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  return /^[\d\s+()-]{7,20}$/.test(phone);
}
