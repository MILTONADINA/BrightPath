import { useState, useRef } from "react";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { readExcelFile } from "@/lib/excel-utils";
import { parseCsvLine } from "@/lib/csv/parseCsvLine";

export interface ValidationError { row: number; field: string; message: string; value?: string }

export interface ParsedStudent {
  row: number; full_name: string; email: string; phone: string;
  date_of_birth: string; gender: string; admission_number: string;
  admission_date: string; class_name?: string; guardian_name: string;
  guardian_phone: string; guardian_email: string;
  guardian_relationship: string; medical_info?: string;
  guardian_id?: string;
}

// Input Normalization Helpers
const normalizeGender = (input: string): string => {
  const normalized = input.toLowerCase().trim();
  if (["m", "male", "boy", "man"].includes(normalized)) return "male";
  if (["f", "female", "girl", "woman"].includes(normalized)) return "female";
  if (["o", "other", "non-binary", "nb", "prefer not to say"].includes(normalized))
    return "other";
  return normalized;
};

const normalizeGuardianRelationship = (input: string): string => {
  const normalized = input.toLowerCase().trim();
  if (["mom", "mother", "mum", "mama", "ma"].includes(normalized)) return "mother";
  if (["dad", "father", "papa", "pa"].includes(normalized)) return "father";
  if (["grandma", "grandmother", "nana", "granny"].includes(normalized)) return "grandmother";
  if (["grandpa", "grandfather", "gramps"].includes(normalized)) return "grandfather";
  return normalized;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[1-9]\d{1,14}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const validateRow = (row: ParsedStudent): ValidationError[] => {
  const errors: ValidationError[] = [];
  const r = row.row;
  const push = (field: string, message: string, value?: string) =>
    errors.push({ row: r, field, message, value });

  if (!row.full_name?.trim()) push("full_name", "Full name is required");
  if (!row.email?.trim()) push("email", "Email is required");
  else if (!EMAIL_RE.test(row.email)) push("email", "Invalid email format", row.email);
  if (!row.admission_number?.trim()) push("admission_number", "Admission number is required");
  if (!row.date_of_birth) push("date_of_birth", "Date of birth is required");
  else if (!DATE_RE.test(row.date_of_birth)) push("date_of_birth", "Invalid date format (use YYYY-MM-DD)", row.date_of_birth);
  if (row.gender && !["male", "female", "other"].includes(row.gender.toLowerCase()))
    push("gender", "Gender must be male, female, or other", row.gender);
  if (row.phone && !PHONE_RE.test(row.phone.replace(/\s/g, "")))
    push("phone", "Invalid phone number format", row.phone);
  if (row.guardian_email && !EMAIL_RE.test(row.guardian_email))
    push("guardian_email", "Invalid guardian email format", row.guardian_email);
  return errors;
};

const STUDENT_FIELDS: (keyof Omit<ParsedStudent, "row">)[] = [
  "full_name", "email", "phone", "date_of_birth", "gender",
  "admission_number", "admission_date", "class_name",
  "guardian_name", "guardian_phone", "guardian_email",
  "guardian_relationship", "medical_info", "guardian_id",
];

const makeEmptyRow = (index: number): ParsedStudent => ({
  row: index + 2,
  full_name: "", email: "", phone: "", date_of_birth: "", gender: "",
  admission_number: "", admission_date: "", class_name: "",
  guardian_name: "", guardian_phone: "", guardian_email: "",
  guardian_relationship: "", medical_info: "", guardian_id: "",
});

const applyNormalization = (row: ParsedStudent): void => {
  if (row.gender) row.gender = normalizeGender(row.gender);
  if (row.guardian_relationship)
    row.guardian_relationship = normalizeGuardianRelationship(row.guardian_relationship);
};

const parseCSV = (text: string): ParsedStudent[] => {
  const lines = text.split("\n").filter((line) => line.trim());
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());

  return lines.slice(1).map((line, index) => {
    const values = parseCsvLine(line);
    const row = makeEmptyRow(index);
    headers.forEach((header, i) => {
      const value = values[i]?.trim() || "";
      if (header in row && header !== "row") {
        (row as unknown as Record<string, string>)[header] = value;
      }
    });
    applyNormalization(row);
    return row;
  });
};

const parseExcel = async (file: File): Promise<ParsedStudent[]> => {
  try {
    const result = await readExcelFile(file);
    const jsonData = result.data;

    if (jsonData.length === 0) {
      throw new Error("Excel file must contain headers and at least one data row");
    }

    const parsed = jsonData.map((rowData, index) => {
      const row = makeEmptyRow(index);
      for (const field of STUDENT_FIELDS) {
        if ((rowData as Record<string, unknown>)[field] !== undefined) {
          (row as unknown as Record<string, string>)[field] =
            String((rowData as Record<string, unknown>)[field]).trim();
        }
      }
      applyNormalization(row);
      return row;
    });

    return parsed;
  } catch (error: unknown) {
    throw new Error(
      `Failed to parse Excel file: ${error instanceof Error ? error.message : String(error)}`
    );
  }
};

export function useStudentImportParse(correlationId: string) {
  const [isValidating, setIsValidating] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedStudent[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setParsedData([]);
    setValidationErrors([]);

    try {
      await Analytics.trackImportValidationStarted("students", correlationId);

      let parsed: ParsedStudent[];

      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
        parsed = await parseExcel(file);
      } else if (file.name.endsWith(".csv")) {
        const text = await file.text();
        parsed = parseCSV(text);
      } else {
        throw new Error("Unsupported file format. Please upload CSV or Excel files.");
      }

      setParsedData(parsed);

      const allErrors: ValidationError[] = [];
      parsed.forEach((row) => {
        const errors = validateRow(row);
        allErrors.push(...errors);
      });

      setValidationErrors(allErrors);

      if (allErrors.length === 0) {
        await Analytics.trackImportValidationSucceeded("students", parsed.length, correlationId);
        toast({
          title: "Validation Successful",
          description: `${parsed.length} students ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed("students", allErrors.length, correlationId);
        toast({
          title: "Validation Errors Found",
          description: `Found ${allErrors.length} errors in ${parsed.length} rows`,
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) || "Failed to parse file",
        variant: "destructive",
      });
    } finally {
      setIsValidating(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return { isValidating, parsedData, validationErrors, fileInputRef, handleFileUpload };
}
