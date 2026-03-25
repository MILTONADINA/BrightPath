import { useState } from "react";
import { toast } from "sonner";
import * as studentsApi from "@/lib/api/students";
import * as gradesApi from "@/lib/api/grades";
import Papa from "papaparse";
import { prodConsole } from "@/lib/production-logger";

// Re-export types from API
export type { StudentImportRecord } from "@/lib/api/students";
export type { GradeImportRecord } from "@/lib/api/grades";

export function useImport() {
  const [isImporting, setIsImporting] = useState(false);

  const parseCSV = (text: string): unknown[] => {
    // Use papaparse for proper CSV parsing (handles quoted fields, escapes, etc.)
    const parsed = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim(),
      transform: (value: string) => value.trim(),
    });

    if (parsed.errors.length > 0) {
      prodConsole.error("CSV parsing errors:", parsed.errors);
      toast.error(`CSV parsing errors: ${parsed.errors.map(e => e.message).join(", ")}`);
    }

    return parsed.data as unknown[];
  };

  const importStudents = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const students = parseCSV(text);

      if (!students.length) {
        throw new Error("No valid data found in file");
      }

      // Validate required fields
      const requiredFields = ["full_name", "admission_number", "date_of_birth"];
      const missingFields = requiredFields.filter(
        field => !Object.prototype.hasOwnProperty.call(students[0], field)
      );

      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(", ")}`);
      }

      // Import students via Edge Function for secure user creation
      const typedStudents = students as studentsApi.StudentImportRecord[];
      const result = await studentsApi.importStudentsViaEdgeFunction(typedStudents);

      toast.success(`Imported ${result.successful} students successfully${result.failed > 0 ? ` (${result.failed} failed)` : ""}`);
    } catch (error: unknown) {
      toast.error(`Import failed: ${(error instanceof Error ? error.message : String(error))}`);
    } finally {
      setIsImporting(false);
    }
  };

  const importGrades = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const grades = parseCSV(text);

      if (!grades.length) {
        throw new Error("No valid data found in file");
      }

      // Get tenant context
      const context = await studentsApi.getCurrentUserContext();

      // Import grades
      const typedGrades = grades as gradesApi.GradeImportRecord[];
      const result = await gradesApi.importGrades(typedGrades, context.tenant_id!);

      toast.success(`Imported ${result.successful} grades${result.failed > 0 ? ` (${result.failed} failed)` : ""}`);
    } catch (error: unknown) {
      toast.error(`Import failed: ${(error instanceof Error ? error.message : String(error))}`);
    } finally {
      setIsImporting(false);
    }
  };

  return {
    importStudents,
    importGrades,
    isImporting,
  };
}
