import { supabase } from "@/integrations/supabase/client";
import { createInvitation } from "./auth/invitations";
import { safeLogger, sanitizeErrorMessage } from "@/lib/pii-safe-logger";
import { z } from "zod";

// CSV-friendly validation schemas (handle string dates, optional fields)
const studentCSVSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(255)
      .optional()
      .or(z.literal("")),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid phone number")
      .optional()
      .or(z.literal("")),
    date_of_birth: z
      .string()
      .optional()
      .transform((val) => {
        if (!val || val.trim() === "") return null;
        const date = new Date(val);
        return isNaN(date.getTime()) ? null : date.toISOString().split("T")[0];
      }),
    gender: z.enum(["male", "female", "other"]).optional().default("male"),
    admission_number: z
      .string()
      .trim()
      .min(3, "Admission number must be at least 3 characters")
      .max(50),
    admission_date: z
      .string()
      .optional()
      .transform((val) => {
        if (!val || val.trim() === "")
          return new Date().toISOString().split("T")[0];
        const date = new Date(val);
        return isNaN(date.getTime())
          ? new Date().toISOString().split("T")[0]
          : date.toISOString().split("T")[0];
      }),
    guardian_name: z
      .string()
      .trim()
      .min(2, "Guardian name must be at least 2 characters")
      .max(100)
      .optional()
      .or(z.literal("")),
    guardian_phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid guardian phone number")
      .optional()
      .or(z.literal("")),
    guardian_email: z
      .string()
      .trim()
      .email("Invalid guardian email address")
      .max(255)
      .optional()
      .or(z.literal("")),
    guardian_relationship: z
      .string()
      .trim()
      .min(2, "Relationship must be specified")
      .max(50)
      .optional()
      .or(z.literal("")),
    medical_info: z.string().trim().max(1000).optional().or(z.literal("")),
  })
  .passthrough(); // Allow extra fields from CSV

const staffCSVSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(255)
      .optional()
      .or(z.literal("")),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid phone number")
      .optional()
      .or(z.literal("")),
    role: z.string().trim().min(1, "Role is required"),
    department_name: z.string().trim().optional().or(z.literal("")),
    hire_date: z
      .string()
      .optional()
      .transform((val) => {
        if (!val || val.trim() === "")
          return new Date().toISOString().split("T")[0];
        const date = new Date(val);
        return isNaN(date.getTime())
          ? new Date().toISOString().split("T")[0]
          : date.toISOString().split("T")[0];
      }),
    username: z.string().trim().optional().or(z.literal("")),
  })
  .passthrough();

const courseCSVSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "Course code must be at least 2 characters")
      .max(20),
    name: z
      .string()
      .trim()
      .min(2, "Course name must be at least 2 characters")
      .max(200),
    program: z.string().trim().optional().or(z.literal("")),
    department: z.string().trim().optional().or(z.literal("")),
    credits: z
      .string()
      .optional()
      .transform((val) => {
        if (!val || val.trim() === "") return undefined;
        const num = Number(val);
        return isNaN(num) ? undefined : num;
      }),
    description: z.string().trim().max(1000).optional().or(z.literal("")),
  })
  .passthrough();

export interface StudentCSVRow {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: "male" | "female" | "other";
  admission_number: string;
  admission_date?: string;
  guardian_name: string;
  guardian_phone: string;
  guardian_email: string;
  guardian_relationship: string;
  medical_info?: string;
}

export interface StaffCSVRow {
  full_name: string;
  email: string;
  phone: string;
  role: string; // admin, principal, teacher, finance, exam_officer, hod
  department_name?: string;
  hire_date?: string;
}

export interface CourseCSVRow {
  code: string;
  name: string;
  program?: string;
  department?: string;
  credits?: number;
  description?: string;
}

export interface FeeStructureCSVRow {
  name: string;
  description?: string;
  amount: number;
  due_date?: string;
  category?: string;
  is_mandatory?: boolean;
}

export interface ImportResult {
  success: number;
  failed: number;
  errors: Array<{
    row: number;
    error: string;
    data: Partial<StudentCSVRow | StaffCSVRow>;
  }>;
  credentials?: Array<{
    email: string;
    name: string;
    temporaryPassword: string;
  }>;
}

/** Header normalization and helpers **/
const studentHeaderAliases: Record<string, string[]> = {
  full_name: ["name", "student name", "full name"],
  admission_number: ["admission no", "admission number", "adm_no", "adm"],
  date_of_birth: ["dob", "date of birth", "birth_date"],
  gender: ["sex"],
  phone: ["phone number", "contact", "mobile"],
  admission_date: ["date admitted", "admission date"],
  guardian_name: ["parent name", "guardian", "parent"],
  guardian_phone: ["parent phone", "guardian phone", "parent contact"],
  guardian_email: ["parent email"],
  guardian_relationship: ["relationship"],
  medical_info: ["medical", "health info"],
};

const roleNormalizeMap: Record<string, string> = {
  administrator: "admin",
  school_admin: "admin",
  finance_officer: "finance",
  "finance officer": "finance",
  "exam officer": "exam_officer",
  examofficer: "exam_officer",
  "head of department": "hod",
  hod: "hod",
  principal: "principal",
  teacher: "teacher",
  admin: "admin",
  finance: "finance",
};

function getFirstDefined(
  row: Record<string, unknown>,
  keys: string[]
): unknown {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "")
      return row[k];
  }
  return "";
}

function normalizeStudentRow(row: Record<string, unknown>) {
  const norm: Record<string, unknown> = {};
  // copy direct fields if present
  Object.keys(studentHeaderAliases).forEach((target) => {
    const aliases = [target, ...studentHeaderAliases[target]];
    norm[target] = getFirstDefined(row, aliases);
  });
  // ensure strings
  Object.keys(norm).forEach((k) => {
    if (typeof norm[k] === "string") norm[k] = norm[k].trim();
  });
  return norm;
}

function normalizeRole(role: unknown): string {
  if (!role) return "";
  const r = String(role).toLowerCase().trim().replace(/\s+/g, " ");
  return roleNormalizeMap[r] || r.replace(/\s+/g, "_");
}

function normalizeStaffRow(row: Record<string, unknown>) {
  return {
    full_name: (row.full_name || row.name || "").toString().trim(),
    email: (row.email || "").toString().trim(),
    phone: (row.phone || row.contact || "").toString().trim(),
    role: normalizeRole(row.role),
    department_name: (row.department_name || row.department || row.dept || "")
      .toString()
      .trim(),
    hire_date: (row.hire_date || row.date_hired || row.start_date || "")
      .toString()
      .trim(),
    username: (row.username || "").toString().trim(),
  };
}

/**
 * Parse CSV file to JSON
 */
export async function parseCSV(
  file: File
): Promise<Array<Record<string, unknown> & { _rowNumber: number }>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split("\n").filter((line) => line.trim());

      if (lines.length < 2) {
        reject(
          new Error("CSV file must have header and at least one data row")
        );
        return;
      }

      const headers = lines[0].split(",").map((h) => h.trim());
      const data = lines.slice(1).map((line, index) => {
        const values = line.split(",").map((v) => v.trim());
        const row: Record<string, unknown> & { _rowNumber: number } = {
          _rowNumber: index + 2,
        }; // +2 because of 0-index and header

        headers.forEach((header, i) => {
          row[header] = values[i] || "";
        });

        return row;
      });

      resolve(data);
    };

    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

/**
 * Validate and import students in bulk
 */
export async function bulkImportStudents(
  data: Array<Record<string, unknown> & { _rowNumber?: number }>,
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  safeLogger.logMetrics({
    action: "bulk_student_import_start",
    totalRows: data.length,
  });

  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  // Ensure user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();
  safeLogger.log("Auth check complete");

  if (!user) {
    throw new Error("You must be signed in to import students.");
  }

  // Ensure school context
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tenant_id, school_id")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile?.school_id) {
    throw new Error(
      "You must have a school assigned to import students. Contact your administrator."
    );
  }

  // Check bulk import quota before processing
  const { checkQuotaAvailable } = await import(
    "@/lib/entitlements/quotaService"
  );
  const bulkQuotaCheck = await checkQuotaAvailable(
    profile.tenant_id,
    "bulk_imports",
    1
  );
  if (!bulkQuotaCheck.allowed) {
    throw new Error(
      bulkQuotaCheck.reason ||
        "Bulk import quota exceeded. Please upgrade your plan."
    );
  }

  // Check student quota for the number of students being imported
  const studentQuotaCheck = await checkQuotaAvailable(
    profile.tenant_id,
    "max_students",
    data.length
  );
  if (!studentQuotaCheck.allowed) {
    throw new Error(
      studentQuotaCheck.reason ||
        `Cannot import ${data.length} students. Student limit reached. Please upgrade your plan.`
    );
  }

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;

    // Normalize the row to handle different header variations
    const row = normalizeStudentRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    try {
      // Validate with Zod schema
      const validationResult = studentCSVSchema.safeParse(row);
      if (!validationResult.success) {
        const errors = validationResult.error.errors
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("; ");
        throw new Error(`Validation failed: ${errors}`);
      }
      const validatedRow = validationResult.data;

      safeLogger.logRow(rowNum, "processing", "Creating profile");
      // Call RPC function with validated data
      const { data: created, error } = await supabase.rpc(
        "create_student_with_profile",
        {
          p_full_name: validatedRow.full_name,
          p_email:
            (validatedRow.email && validatedRow.email.trim()) ||
            `${validatedRow.admission_number}@students.local`,
          p_phone: validatedRow.phone || "",
          p_date_of_birth: validatedRow.date_of_birth || null,
          p_gender: validatedRow.gender || "male",
          p_admission_number: validatedRow.admission_number,
          p_admission_date:
            validatedRow.admission_date ||
            new Date().toISOString().split("T")[0],
          p_guardian_name: validatedRow.guardian_name || "",
          p_guardian_phone: validatedRow.guardian_phone || "",
          p_guardian_email: validatedRow.guardian_email || "",
          p_guardian_relationship: validatedRow.guardian_relationship || "",
          p_medical_info: validatedRow.medical_info || null,
        }
      );

      if (error) {
        safeLogger.logRow(rowNum, "error", "RPC failed");

        // Provide user-friendly error messages
        if (
          error.message?.includes("foreign key") &&
          error.message?.includes("school_id")
        ) {
          throw new Error(
            "School context missing. Please ensure you have a school assigned."
          );
        } else if (
          error.message?.includes("duplicate key") &&
          error.message?.includes("admission_number")
        ) {
          throw new Error(`Admission number already exists.`);
        } else if (
          error.message?.includes("duplicate key") &&
          error.message?.includes("email")
        ) {
          throw new Error(`Email already exists.`);
        } else {
          throw new Error(sanitizeErrorMessage(error));
        }
      }

      safeLogger.logRow(rowNum, "success", "Profile created");

      // Step 2: Optionally create invitation if contact info available
      if (validatedRow.email || validatedRow.phone) {
        const username = validatedRow.admission_number
          .toLowerCase()
          .replace(/\s+/g, ".");
        safeLogger.logRow(rowNum, "processing", "Creating invitation");

        const inviteResult = await createInvitation({
          username,
          display_name: validatedRow.full_name,
          email: validatedRow.email || undefined,
          phone: validatedRow.phone || undefined,
          role: "student",
          tenant_note: `Bulk imported on ${new Date().toLocaleDateString()}`,
        });

        if (!inviteResult.success) {
          safeLogger.logRow(rowNum, "error", "Invitation failed");
          // Log warning but don't fail the student import
        }
      }

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: { name: "[REDACTED]", admission: "[REDACTED]" },
      });
    }

    // Report progress
    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_student_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}

/**
 * Validate and import staff in bulk using new invitation system
 */
export async function bulkImportStaff(
  data: Array<Record<string, unknown> & { _rowNumber?: number }>,
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: [],
    credentials: [],
  };

  // Valid roles - must match app_role enum and AddStaffDialog
  const validRoles = [
    "admin",
    "principal",
    "teacher",
    "finance",
    "exam_officer",
    "hod",
  ];

  // Ensure user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("You must be signed in to import staff.");
  }

  safeLogger.logMetrics({
    action: "bulk_staff_import_start",
    totalRows: data.length,
  });

  // Get current tenant and school
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tenant_id, school_id")
    .eq("id", user.id)
    .single();
  if (profileError || !profile) {
    throw new Error("Unable to load your profile (tenant/school).");
  }

  // Preflight: ensure school context
  if (!profile.school_id) {
    throw new Error(
      "You must have a school assigned to import staff. Contact your administrator."
    );
  }

  // Check bulk import quota before processing
  const { checkQuotaAvailable } = await import(
    "@/lib/entitlements/quotaService"
  );
  const bulkQuotaCheck = await checkQuotaAvailable(
    profile.tenant_id,
    "bulk_imports",
    1
  );
  if (!bulkQuotaCheck.allowed) {
    throw new Error(
      bulkQuotaCheck.reason ||
        "Bulk import quota exceeded. Please upgrade your plan."
    );
  }

  // Check staff quota for the number of staff being imported
  const staffQuotaCheck = await checkQuotaAvailable(
    profile.tenant_id,
    "max_staff",
    data.length
  );
  if (!staffQuotaCheck.allowed) {
    throw new Error(
      staffQuotaCheck.reason ||
        `Cannot import ${data.length} staff members. Staff limit reached. Please upgrade your plan.`
    );
  }

  // Build department cache and auto-create missing departments
  const deptCache: Record<string, string> = {};
  const uniqueDeptNames = Array.from(
    new Set(
      data
        .map((r) => (r.department_name || "").toString().trim())
        .filter(Boolean)
        .flatMap((name: string) =>
          name
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean)
        )
    )
  );

  for (const name of uniqueDeptNames) {
    const { data: existing, error: findErr } = await supabase
      .from("departments")
      .select("id")
      .eq("school_id", profile.school_id)
      .ilike("name", name)
      .maybeSingle();

    if (!findErr && existing) {
      deptCache[name.toLowerCase()] = existing.id;
      continue;
    }

    // Create department if not found
    const code =
      name
        .replace(/[^a-zA-Z]/g, "")
        .toUpperCase()
        .slice(0, 4) || "DEPT";
    const { data: created, error: createErr } = await supabase
      .from("departments")
      .insert({ name, code, school_id: profile.school_id })
      .select("id")
      .single();
    if (createErr) {
      safeLogger.log("Failed to create department");
      continue;
    }
    deptCache[name.toLowerCase()] = created!.id;
  }

  // Enforce single principal per school (existing roles or pending invites)
  const { data: existingPrincipals } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("school_id", profile.school_id)
    .eq("role", "principal");
  const { data: pendingPrincipals } = await supabase
    .from("user_invitations_v2")
    .select("id")
    .eq("tenant_id", profile.tenant_id)
    .eq("role", "principal")
    .eq("status", "pending");
  const principalTaken =
    (existingPrincipals?.length || 0) + (pendingPrincipals?.length || 0) > 0;
  let principalAssignedInThisImport = false;

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;

    // Normalize the row to handle different header variations
    const row = normalizeStaffRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    try {
      // Validate with Zod schema
      const validationResult = staffCSVSchema.safeParse(row);
      if (!validationResult.success) {
        const errors = validationResult.error.errors
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("; ");
        throw new Error(`Validation failed: ${errors}`);
      }
      const validatedRow = validationResult.data;

      // Validate role
      const normalizedRole = validatedRow.role.toLowerCase().trim();
      if (!validRoles.includes(normalizedRole)) {
        throw new Error(
          `Invalid role: ${
            validatedRow.role
          }. Must be one of: ${validRoles.join(", ")}`
        );
      }

      // Get department ID if specified
      let departmentId: string | null = null;
      const rawDept = (validatedRow.department_name || "").toString().trim();
      if (rawDept) {
        const names = rawDept
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean);
        if (normalizedRole === "hod") {
          if (names.length !== 1) {
            throw new Error(
              `HOD must have exactly one department (got: ${rawDept})`
            );
          }
        }
        const first = names[0];
        if (first) {
          const key = first.toLowerCase();
          if (deptCache[key]) {
            departmentId = deptCache[key];
          } else {
            // Last resort lookup
            const { data: dept, error: deptError } = await supabase
              .from("departments")
              .select("id")
              .eq("school_id", profile.school_id)
              .ilike("name", first)
              .maybeSingle();
            departmentId = dept?.id || null;
          }
        }
      }

      // Enforce single principal
      if (normalizedRole === "principal") {
        if (principalTaken || principalAssignedInThisImport) {
          throw new Error(
            "A principal already exists or is pending for this school/tenant."
          );
        }
        principalAssignedInThisImport = true;
      }

      // Step 1: Create staff in DB first (DB-first approach)
      const { data: dbResult, error: dbError } = await supabase.rpc(
        "create_staff_member_atomic",
        {
          p_full_name: validatedRow.full_name,
          p_email:
            validatedRow.email ||
            `${validatedRow.full_name
              .toLowerCase()
              .replace(/\s+/g, ".")}@temp.local`,
          p_phone: validatedRow.phone || "",
          p_role: normalizedRole,
          p_department_id: departmentId,
          p_hire_date:
            validatedRow.hire_date || new Date().toISOString().split("T")[0],
        }
      );

      const rpcResult = dbResult as {
        success?: boolean;
        error?: string;
      } | null;

      if (dbError || !rpcResult?.success) {
        const errorDetail =
          rpcResult?.error ||
          dbError?.message ||
          "Failed to create staff in database";
        safeLogger.logRow(rowNum, "error", "DB creation failed");
        throw new Error(sanitizeErrorMessage(errorDetail));
      }

      safeLogger.logRow(rowNum, "success", "Staff created");

      // Step 2: Optionally create invitation
      const username =
        validatedRow.username ||
        validatedRow.full_name
          .toLowerCase()
          .replace(/\s+/g, ".")
          .replace(/[^a-z0-9._-]/g, "");

      try {
        safeLogger.logRow(rowNum, "processing", "Creating invitation");
        const inviteResult = await createInvitation({
          username,
          display_name: validatedRow.full_name,
          email: validatedRow.email || undefined,
          phone: validatedRow.phone || undefined,
          role: normalizedRole,
          department_id: departmentId || undefined,
          tenant_note: `Imported from CSV on ${new Date().toLocaleDateString()}`,
        });

        if (inviteResult.success) {
          result.credentials!.push({
            email: validatedRow.email || username,
            name: validatedRow.full_name,
            temporaryPassword: inviteResult.tempPassword || "N/A",
          });
        } else {
          safeLogger.logRow(rowNum, "error", "Invitation failed");
        }
      } catch (inviteError: unknown) {
        safeLogger.logRow(rowNum, "error", "Invitation failed");
      }

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: {
          name: "[REDACTED]",
          email: "[REDACTED]",
          role: validatedRow?.role || "[REDACTED]",
        },
      });
    }

    // Report progress
    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_staff_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}

/**
 * Normalize course row headers
 */
function normalizeCourseRow(row: Record<string, unknown>): CourseCSVRow {
  const normalized: Record<string, unknown> = {};

  Object.entries(row).forEach(([key, value]) => {
    const lowerKey = key.toLowerCase().trim();
    if (lowerKey === "course_code" || lowerKey === "code")
      normalized.code = value;
    else if (
      lowerKey === "course_name" ||
      lowerKey === "name" ||
      lowerKey === "title"
    )
      normalized.name = value;
    else if (lowerKey === "program" || lowerKey === "program_name")
      normalized.program = value;
    else if (
      lowerKey === "department" ||
      lowerKey === "department_name" ||
      lowerKey === "dept"
    )
      normalized.department = value;
    else if (lowerKey === "credits" || lowerKey === "credit_hours")
      normalized.credits = value;
    else if (lowerKey === "description" || lowerKey === "desc")
      normalized.description = value;
    else normalized[key] = value;
  });

  return normalized as CourseCSVRow;
}

/**
 * Validate and import courses in bulk
 */
export async function bulkImportCourses(
  data: Array<Record<string, unknown> & { _rowNumber?: number }>,
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("You must be signed in to import courses.");
  }

  safeLogger.logMetrics({
    action: "bulk_course_import_start",
    totalRows: data.length,
  });

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tenant_id, school_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    throw new Error("Unable to load your profile (tenant/school).");
  }

  if (!profile.school_id) {
    throw new Error(
      "You must have a school assigned to import courses. Contact your administrator."
    );
  }

  // Get or create programs and departments cache
  const programCache: Record<string, string> = {};
  const departmentCache: Record<string, string> = {};

  // Fetch existing programs
  const { data: programs } = await supabase
    .from("programs")
    .select("id, name")
    .eq("school_id", profile.school_id);

  programs?.forEach((p) => {
    programCache[p.name.toLowerCase()] = p.id;
  });

  // Fetch existing departments
  const { data: departments } = await supabase
    .from("departments")
    .select("id, name")
    .eq("school_id", profile.school_id);

  departments?.forEach((d) => {
    departmentCache[d.name.toLowerCase()] = d.id;
  });

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;
    const row = normalizeCourseRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    try {
      // Validate with Zod schema
      const validationResult = courseCSVSchema.safeParse(row);
      if (!validationResult.success) {
        const errors = validationResult.error.errors
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("; ");
        throw new Error(`Validation failed: ${errors}`);
      }
      const validatedRow = validationResult.data;

      // Get or create program
      let programId: string | null = null;
      if (validatedRow.program) {
        const programKey = validatedRow.program.toLowerCase().trim();
        if (programCache[programKey]) {
          programId = programCache[programKey];
        } else {
          // Try to find by name
          const { data: existingProgram } = await supabase
            .from("programs")
            .select("id")
            .eq("school_id", profile.school_id)
            .ilike("name", validatedRow.program)
            .maybeSingle();

          if (existingProgram) {
            programId = existingProgram.id;
            programCache[programKey] = programId;
          } else {
            // Create new program
            const { data: newProgram, error: progError } = await supabase
              .from("programs")
              .insert({
                school_id: profile.school_id,
                name: validatedRow.program,
                level: "other", // Default level
              })
              .select("id")
              .single();

            if (!progError && newProgram) {
              programId = newProgram.id;
              programCache[programKey] = programId;
            }
          }
        }
      }

      // Get or create department
      let departmentId: string | null = null;
      if (validatedRow.department) {
        const deptKey = validatedRow.department.toLowerCase().trim();
        if (departmentCache[deptKey]) {
          departmentId = departmentCache[deptKey];
        } else {
          const { data: existingDept } = await supabase
            .from("departments")
            .select("id")
            .eq("school_id", profile.school_id)
            .ilike("name", validatedRow.department)
            .maybeSingle();

          if (existingDept) {
            departmentId = existingDept.id;
            departmentCache[deptKey] = departmentId;
          } else {
            const code =
              validatedRow.department
                .replace(/[^a-zA-Z]/g, "")
                .toUpperCase()
                .slice(0, 4) || "DEPT";
            const { data: newDept, error: deptError } = await supabase
              .from("departments")
              .insert({
                school_id: profile.school_id,
                name: validatedRow.department,
                code,
              })
              .select("id")
              .single();

            if (!deptError && newDept) {
              departmentId = newDept.id;
              departmentCache[deptKey] = departmentId;
            }
          }
        }
      }

      // Check if course already exists
      const { data: existing } = await supabase
        .from("courses")
        .select("id")
        .eq("code", validatedRow.code.trim().toUpperCase())
        .maybeSingle();

      if (existing) {
        throw new Error(`Course with code ${validatedRow.code} already exists`);
      }

      // Create course
      const { error: courseError } = await supabase.from("courses").insert({
        code: validatedRow.code.trim().toUpperCase(),
        name: validatedRow.name.trim(),
        program_id: programId,
        department_id: departmentId,
        credits: validatedRow.credits || null,
      });

      if (courseError) {
        throw new Error(courseError.message || "Failed to create course");
      }

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: {
          code: validatedRow?.code || "[REDACTED]",
          name: validatedRow?.name || "[REDACTED]",
        },
      });
    }

    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_course_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}

/**
 * Normalize fee structure row headers
 */
function normalizeFeeStructureRow(
  row: Record<string, unknown>
): FeeStructureCSVRow {
  const normalized: Record<string, unknown> = {};

  Object.entries(row).forEach(([key, value]) => {
    const lowerKey = key.toLowerCase().trim();
    if (lowerKey === "fee_name" || lowerKey === "name" || lowerKey === "title")
      normalized.name = value;
    else if (lowerKey === "description" || lowerKey === "desc")
      normalized.description = value;
    else if (lowerKey === "amount" || lowerKey === "fee_amount")
      normalized.amount = value;
    else if (lowerKey === "due_date" || lowerKey === "due")
      normalized.due_date = value;
    else if (lowerKey === "category" || lowerKey === "fee_category")
      normalized.category = value;
    else if (lowerKey === "is_mandatory" || lowerKey === "mandatory") {
      normalized.is_mandatory =
        value === "true" || value === true || value === "yes" || value === 1;
    } else normalized[key] = value;
  });

  return normalized as FeeStructureCSVRow;
}

/**
 * Validate and import fee structures in bulk
 */
export async function bulkImportFeeStructures(
  data: Array<Record<string, unknown> & { _rowNumber?: number }>,
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("You must be signed in to import fee structures.");
  }

  safeLogger.logMetrics({
    action: "bulk_fee_structure_import_start",
    totalRows: data.length,
  });

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tenant_id, school_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    throw new Error("Unable to load your profile (tenant/school).");
  }

  if (!profile.school_id) {
    throw new Error(
      "You must have a school assigned to import fee structures. Contact your administrator."
    );
  }

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;
    const row = normalizeFeeStructureRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    try {
      if (!row.name || !row.amount) {
        throw new Error("Missing required fields: name, amount");
      }

      const amount = Number(row.amount);
      if (isNaN(amount) || amount <= 0) {
        throw new Error(`Invalid amount: ${row.amount}`);
      }

      // Create fee profile (fee structure)
      const { error: feeError } = await supabase.from("fee_profiles").insert({
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        name: row.name.trim(),
        description: row.description?.trim() || null,
        amount: amount,
        is_mandatory: row.is_mandatory ?? true,
      });

      if (feeError) {
        throw new Error(feeError.message || "Failed to create fee structure");
      }

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: { name: row.name, amount: row.amount },
      });
    }

    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_fee_structure_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}
