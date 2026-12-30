import { readExcelFile } from "@/lib/excel-utils";
import { parseCsvLine } from "@/lib/csv/parseCsvLine";
import type { ParsedClass, ValidationError } from "./classesImportTypes";

export function validateRow(row: ParsedClass): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!row.name?.trim()) {
    errors.push({
      row: row.row,
      field: "name",
      message: "Class name is required",
    });
  }

  if (!row.program?.trim()) {
    errors.push({
      row: row.row,
      field: "program",
      message: "Program is required",
    });
  }

  if (row.capacity && isNaN(Number(row.capacity))) {
    errors.push({
      row: row.row,
      field: "capacity",
      message: "Capacity must be a number",
      value: String(row.capacity),
    });
  }

  return errors;
}

const CLASS_TEXT_FIELDS = ["name", "program", "academic_year", "class_teacher_email"] as const;
type ClassTextField = (typeof CLASS_TEXT_FIELDS)[number];
const isClassTextField = (header: string): header is ClassTextField =>
  (CLASS_TEXT_FIELDS as readonly string[]).includes(header);

export function parseCSV(text: string): ParsedClass[] {
  const lines = text.split("\n").filter((line) => line.trim());
  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  // R48/R49: comma files honor quoted fields (parseCsvLine); TSV keeps the split.
  const splitRow = (line: string) =>
    delimiter === "," ? parseCsvLine(line) : line.split(delimiter);
  const headers = splitRow(lines[0]).map((h) => h.trim().toLowerCase());

  return lines.slice(1).map((line, index) => {
    const values = splitRow(line);
    const row: ParsedClass = {
      row: index + 2,
      name: "",
      program: "",
      capacity: undefined,
      academic_year: undefined,
      class_teacher_email: "",
    };

    headers.forEach((header, i) => {
      const value = values[i]?.trim() || "";
      if (header === "capacity" && value) {
        row.capacity = parseInt(value) || undefined;
      } else if (isClassTextField(header)) {
        Object.assign(row, { [header]: value });
      }
    });

    return row;
  });
}

export async function parseExcel(file: File): Promise<ParsedClass[]> {
  const result = await readExcelFile(file);
  const jsonData = result.data;

  if (jsonData.length === 0) {
    throw new Error(
      "Excel file must contain headers and at least one data row"
    );
  }

  return jsonData.map((rowData, index) => {
    const row: ParsedClass = {
      row: index + 2,
      name: "",
      program: "",
      capacity: undefined,
      academic_year: undefined,
      class_teacher_email: "",
    };

    if (rowData.name !== undefined) row.name = String(rowData.name).trim();
    if (rowData.program !== undefined)
      row.program = String(rowData.program).trim();
    if (rowData.capacity !== undefined) {
      const cap = parseInt(String(rowData.capacity));
      row.capacity = isNaN(cap) ? undefined : cap;
    }
    if (rowData.academic_year !== undefined)
      row.academic_year = String(rowData.academic_year).trim();
    if (rowData.class_teacher_email !== undefined)
      row.class_teacher_email = String(rowData.class_teacher_email).trim();

    return row;
  });
}
