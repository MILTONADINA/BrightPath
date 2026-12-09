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

export interface ParsedCourse {
  row: number;
  code: string;
  name: string;
  program: string;
  credits?: number;
  description?: string;
}

/**
 * Validate a single parsed course row.
 */
export function validateRow(row: ParsedCourse): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!row.code?.trim()) {
    errors.push({
      row: row.row,
      field: "code",
      message: "Course code is required",
    });
  }

  if (!row.name?.trim()) {
    errors.push({
      row: row.row,
      field: "name",
      message: "Course name is required",
    });
  }

  if (!row.program?.trim()) {
    errors.push({
      row: row.row,
      field: "program",
      message: "Program is required",
    });
  }

  if (row.credits && (isNaN(row.credits) || row.credits < 0)) {
    errors.push({
      row: row.row,
      field: "credits",
      message: "Credits must be a positive number",
      value: String(row.credits),
    });
  }

  return errors;
}

/**
 * Parse CSV text into ParsedCourse array.
 */
const COURSE_TEXT_FIELDS = ["code", "name", "program", "description"] as const;
type CourseTextField = (typeof COURSE_TEXT_FIELDS)[number];
const isCourseTextField = (header: string): header is CourseTextField =>
  (COURSE_TEXT_FIELDS as readonly string[]).includes(header);

export function parseCSV(text: string): ParsedCourse[] {
  const lines = text.split("\n").filter((line) => line.trim());
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());

  return lines.slice(1).map((line, index) => {
    const values = parseCsvLine(line);
    const row: ParsedCourse = {
      row: index + 2,
      code: "",
      name: "",
      program: "",
      credits: undefined,
      description: undefined,
    };

    headers.forEach((header, i) => {
      const value = values[i]?.trim() || "";
      if (header === "credits" && value) {
        row.credits = parseFloat(value);
      } else if (isCourseTextField(header)) {
        Object.assign(row, { [header]: value });
      }
    });

    return row;
  });
}

/**
 * Parse an Excel file into ParsedCourse array.
 */
export async function parseExcel(file: File): Promise<ParsedCourse[]> {
  const result = await readExcelFile(file);
  const jsonData = result.data;

  if (jsonData.length === 0) {
    throw new Error(
      "Excel file must contain headers and at least one data row"
    );
  }

  return jsonData.map(
    (rowData: Record<string, unknown>, index: number) => {
      const row: ParsedCourse = {
        row: index + 2,
        code: "",
        name: "",
        program: "",
        credits: undefined,
        description: undefined,
      };

      if (rowData.code !== undefined)
        row.code = String(rowData.code).trim();
      if (rowData.name !== undefined)
        row.name = String(rowData.name).trim();
      if (rowData.program !== undefined)
        row.program = String(rowData.program).trim();
      if (rowData.credits !== undefined) {
        const credits = parseFloat(String(rowData.credits));
        row.credits = isNaN(credits) ? undefined : credits;
      }
      if (rowData.description !== undefined)
        row.description = String(rowData.description).trim();

      return row;
    }
  );
}

/**
 * Hook that manages file upload, parsing, and validation state for course imports.
 */
export function useCourseParser(correlationId: string) {
  const [isValidating, setIsValidating] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedCourse[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setParsedData([]);
    setValidationErrors([]);

    try {
      await Analytics.trackImportValidationStarted("courses", correlationId);

      let parsed: ParsedCourse[];

      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
        parsed = await parseExcel(file);
      } else if (file.name.endsWith(".csv")) {
        const text = await file.text();
        parsed = parseCSV(text);
      } else {
        throw new Error(
          "Unsupported file format. Please upload CSV or Excel files."
        );
      }

      setParsedData(parsed);

      const allErrors: ValidationError[] = [];
      parsed.forEach((row) => {
        const errors = validateRow(row);
        allErrors.push(...errors);
      });

      setValidationErrors(allErrors);

      if (allErrors.length === 0) {
        await Analytics.trackImportValidationSucceeded(
          "courses",
          parsed.length,
          correlationId
        );
        toast({
          title: "Validation Successful",
          description: `${parsed.length} courses ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed(
          "courses",
          allErrors.length,
          correlationId
        );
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
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to parse file",
        variant: "destructive",
      });
    } finally {
      setIsValidating(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return {
    isValidating,
    parsedData,
    validationErrors,
    fileInputRef,
    handleFileUpload,
    setParsedData,
    setValidationErrors,
  };
}
