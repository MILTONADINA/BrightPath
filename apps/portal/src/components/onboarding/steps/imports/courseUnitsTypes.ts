import { parseCsvLine } from "@/lib/csv/parseCsvLine";

export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

export interface ParsedCourseUnit {
  row: number;
  course_code: string;
  unit_code: string;
  unit_name: string;
  credits?: number;
  creditsRaw?: string;
  description?: string;
  order_number?: number;
  orderNumberRaw?: string;
}

export interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function mapCourseUnitImportErrors(
  errors: ValidationError[],
  parsedData: ParsedCourseUnit[],
): ValidationError[] {
  return errors.map((error) => ({
    ...error,
    row: parsedData[error.row - 1]?.row ?? error.row,
  }));
}

export function validateRow(row: ParsedCourseUnit): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!row.course_code?.trim()) {
    errors.push({
      row: row.row,
      field: "course_code",
      message: "Course code is required",
    });
  }

  if (!row.unit_code?.trim()) {
    errors.push({
      row: row.row,
      field: "unit_code",
      message: "Unit code is required",
    });
  }

  if (!row.unit_name?.trim()) {
    errors.push({
      row: row.row,
      field: "unit_name",
      message: "Unit name is required",
    });
  }

  if (
    row.creditsRaw &&
    (!Number.isInteger(row.credits) || (row.credits ?? -1) < 0)
  ) {
    errors.push({
      row: row.row,
      field: "credits",
      message: "Credits must be a positive number",
      value: row.creditsRaw,
    });
  }

  if (
    row.orderNumberRaw &&
    (!Number.isInteger(row.order_number) || (row.order_number ?? 0) < 1)
  ) {
    errors.push({
      row: row.row,
      field: "order_number",
      message: "Order number must be a positive integer",
      value: row.orderNumberRaw,
    });
  }

  return errors;
}

const COURSE_UNIT_TEXT_FIELDS = ["course_code", "unit_code", "unit_name", "description"] as const;
type CourseUnitTextField = (typeof COURSE_UNIT_TEXT_FIELDS)[number];
const isCourseUnitTextField = (header: string): header is CourseUnitTextField =>
  (COURSE_UNIT_TEXT_FIELDS as readonly string[]).includes(header);

export function parseCSV(text: string): ParsedCourseUnit[] {
  const lines = text.trim().split("\n");
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());

  return lines.slice(1).map((line, index) => {
    const values = parseCsvLine(line).map((v) => v.trim());
    const row: ParsedCourseUnit = {
      row: index + 2,
      course_code: "",
      unit_code: "",
      unit_name: "",
      credits: undefined,
      description: undefined,
      order_number: undefined,
    };

    headers.forEach((header, i) => {
      const value = values[i];
      if (header === "credits" || header === "order_number") {
        const numValue = value ? Number(value) : undefined;
        if (header === "credits") {
          row.creditsRaw = value;
          row.credits = numValue;
        }
        if (header === "order_number") {
          row.orderNumberRaw = value;
          row.order_number = numValue;
        }
      } else if (isCourseUnitTextField(header)) {
        return Object.assign(row, { [header]: value || '' });
      }
    });

    return row;
  });
}

export async function parseExcel(
  file: File,
  readExcelFile: (file: File) => Promise<{ data: Record<string, unknown>[] }>
): Promise<ParsedCourseUnit[]> {
  const result = await readExcelFile(file);
  const jsonData = result.data;

  if (jsonData.length === 0) {
    throw new Error(
      "Excel file must contain headers and at least one data row"
    );
  }

  const parsed = jsonData.map((rowData, index) => {
    const row: ParsedCourseUnit = {
      row: index + 2,
      course_code: "",
      unit_code: "",
      unit_name: "",
      credits: undefined,
      description: undefined,
      order_number: undefined,
    };

    if (rowData.course_code !== undefined)
      row.course_code = String(rowData.course_code).trim();
    if (rowData.unit_code !== undefined)
      row.unit_code = String(rowData.unit_code).trim();
    if (rowData.unit_name !== undefined)
      row.unit_name = String(rowData.unit_name).trim();
    if (rowData.description !== undefined)
      row.description = String(rowData.description).trim();
    if (rowData.credits !== undefined) {
      row.creditsRaw = String(rowData.credits).trim();
      row.credits = row.creditsRaw ? Number(row.creditsRaw) : undefined;
    }
    if (rowData.order_number !== undefined) {
      row.orderNumberRaw = String(rowData.order_number).trim();
      row.order_number = row.orderNumberRaw ? Number(row.orderNumberRaw) : undefined;
    }

    return row;
  });

  return parsed;
}
