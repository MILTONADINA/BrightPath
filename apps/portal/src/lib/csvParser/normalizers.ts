/** Header normalization and helpers **/
const studentHeaderAliases: Record<string, string[]> = {
  full_name: ["name", "student name", "full name"],
  email: [],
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

export function normalizeStudentRow(row: Record<string, unknown>) {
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

export function normalizeStaffRow(row: Record<string, unknown>) {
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

import type { CourseCSVRow, FeeStructureCSVRow } from "./types";

/**
 * Normalize course row headers
 */
export function normalizeCourseRow(row: Record<string, unknown>): CourseCSVRow {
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

  return normalized as unknown as CourseCSVRow;
}

/**
 * Normalize fee structure row headers
 */
export function normalizeFeeStructureRow(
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

  return normalized as unknown as FeeStructureCSVRow;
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
