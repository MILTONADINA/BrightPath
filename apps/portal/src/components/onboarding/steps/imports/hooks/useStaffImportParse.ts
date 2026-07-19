/**
 * Staff import file parsing and validation.
 * Handles CSV and Excel file reading + per-row validation.
 */
import { useState, useRef } from "react";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { readExcelFile } from "@/lib/excel-utils";
import { parseCsvLine } from "@/lib/csv/parseCsvLine";

export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

export interface ParsedStaff {
  row: number;
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  employee_number: string;
  department: string;
  specialization?: string;
  qualification?: string;
  hire_date: string;
  roles?: string;
  class_teacher_for?: string;
  hod_for?: string;
  subjects_taught?: string;
}

function normalizeGender(input: string): string {
  const n = input.toLowerCase().trim();
  if (["m", "male", "boy", "man"].includes(n)) return "male";
  if (["f", "female", "girl", "woman"].includes(n)) return "female";
  if (["o", "other", "non-binary", "nb"].includes(n)) return "other";
  return n;
}

function validateRow(row: ParsedStaff): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!row.full_name?.trim()) errors.push({ row: row.row, field: "full_name", message: "Full name is required" });
  if (!row.email?.trim()) errors.push({ row: row.row, field: "email", message: "Email is required" });
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) errors.push({ row: row.row, field: "email", message: "Invalid email format", value: row.email });
  if (!row.employee_number?.trim()) errors.push({ row: row.row, field: "employee_number", message: "Employee number is required" });
  if (row.hire_date && !/^\d{4}-\d{2}-\d{2}$/.test(row.hire_date)) errors.push({ row: row.row, field: "hire_date", message: "Invalid date (YYYY-MM-DD)", value: row.hire_date });
  if (row.date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(row.date_of_birth)) errors.push({ row: row.row, field: "date_of_birth", message: "Invalid date (YYYY-MM-DD)", value: row.date_of_birth });
  if (row.gender && !["male", "female", "other"].includes(row.gender.toLowerCase())) errors.push({ row: row.row, field: "gender", message: "Gender must be male, female, or other", value: row.gender });
  if (row.phone && !/^\+?[1-9]\d{1,14}$/.test(row.phone.replace(/\s/g, ""))) errors.push({ row: row.row, field: "phone", message: "Invalid phone format", value: row.phone });
  return errors;
}

function parseCSV(text: string): ParsedStaff[] {
  const lines = text.split("\n").filter(l => l.trim());
  const headers = parseCsvLine(lines[0]).map(h => h.trim().toLowerCase());
  return lines.slice(1).map((line, index) => {
    const values = parseCsvLine(line);
    const row: ParsedStaff = { row: index + 2, full_name: "", email: "", phone: "", date_of_birth: "", gender: "", employee_number: "", department: "", hire_date: "" };
    headers.forEach((header, i) => { if (header in row) (row as Record<string, string | number | undefined>)[header] = values[i]?.trim() || ""; });
    if (row.gender) row.gender = normalizeGender(row.gender);
    return row;
  });
}

async function parseExcel(file: File): Promise<ParsedStaff[]> {
  const result = await readExcelFile(file);
  if (result.data.length === 0) throw new Error("Excel file must contain headers and at least one data row");
  return result.data.map((rowData: Record<string, unknown>, index: number) => {
    const row: ParsedStaff = { row: index + 2, full_name: "", email: "", phone: "", date_of_birth: "", gender: "", employee_number: "", department: "", hire_date: "" };
    for (const key of Object.keys(row)) { if (rowData[key] !== undefined) (row as Record<string, string | number | undefined>)[key] = String(rowData[key]).trim(); }
    if (row.gender) row.gender = normalizeGender(row.gender);
    return row;
  });
}

export function useStaffImportParse(correlationId: string) {
  const [isValidating, setIsValidating] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedStaff[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsValidating(true); setParsedData([]); setValidationErrors([]);

    try {
      await Analytics.trackImportValidationStarted("staff", correlationId);
      let parsed: ParsedStaff[];
      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) parsed = await parseExcel(file);
      else if (file.name.endsWith(".csv")) parsed = parseCSV(await file.text());
      else throw new Error("Unsupported file format. Upload CSV or Excel.");

      setParsedData(parsed);
      const allErrors: ValidationError[] = [];
      parsed.forEach(row => allErrors.push(...validateRow(row)));
      setValidationErrors(allErrors);

      if (allErrors.length === 0) {
        await Analytics.trackImportValidationSucceeded("staff", parsed.length, correlationId);
        toast({ title: "Validation Successful", description: `${parsed.length} staff members ready to import` });
      } else {
        await Analytics.trackImportValidationFailed("staff", allErrors.length, correlationId);
        toast({ title: "Validation Errors Found", description: `Found ${allErrors.length} errors in ${parsed.length} rows`, variant: "destructive" });
      }
    } catch (error: unknown) {
      toast({ title: "Error", description: (error instanceof Error ? error.message : String(error)) || "Failed to parse file", variant: "destructive" });
    } finally {
      setIsValidating(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return { isValidating, parsedData, validationErrors, fileInputRef, handleFileUpload, setParsedData, setValidationErrors };
}
