import { useState } from "react";
import { toast } from "sonner";
import * as studentsApi from "@/lib/api/students";
import * as gradesApi from "@/lib/api/grades";
import Papa from "papaparse";
import { prodConsole } from "@/lib/production-logger";

// Re-export types from API
export type { StudentImportRecord } from "@/lib/api/students";

// Shape of a single parsed grade CSV row. Advertised columns:
// assessment_id, student_id, score (grade/remarks are optional extras).
type GradeImportRow = {
  assessment_id: string;
  student_id: string;
  score: string | number;
};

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
      throw new Error(`CSV parsing errors: ${parsed.errors.map(e => `row ${(e.row ?? 0) + 2}: ${e.message}`).join(", ")}`);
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
      const invalidRows = typedStudents.flatMap((row, index) => {
        const missing = requiredFields.filter((field) => {
          const value = (row as unknown as Record<string, unknown>)[field];
          return typeof value !== 'string' || value.trim().length === 0;
        });
        return missing.length ? [`row ${index + 2}: missing ${missing.join(', ')}`] : [];
      });
      if (invalidRows.length) throw new Error(invalidRows.join('; '));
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

      // Validate required fields (mirrors importStudents' check)
      const requiredFields = ["assessment_id", "student_id", "score"];
      const missingFields = requiredFields.filter(
        field => !Object.prototype.hasOwnProperty.call(grades[0], field)
      );

      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(", ")}`);
      }

      // Group rows by assessment_id — the backend import endpoint is scoped
      // to a single assessment (POST /grades/assessments/:id/import).
      // tenant_id is derived server-side from the JWT, never sent by the client.
      const typedGrades = grades as GradeImportRow[];
      const invalidRows = typedGrades.flatMap((row, index) => {
        const score = Number(row.score);
        const errors = [
          !String(row.assessment_id ?? '').trim() ? 'assessment_id' : '',
          !String(row.student_id ?? '').trim() ? 'student_id' : '',
          !Number.isFinite(score) || score < 0 ? 'score' : '',
        ].filter(Boolean);
        return errors.length ? [`row ${index + 2}: invalid ${errors.join(', ')}`] : [];
      });
      if (invalidRows.length) throw new Error(invalidRows.join('; '));
      const byAssessment = new Map<string, Array<{ student_id: string; score: number }>>();
      for (const row of typedGrades) {
        const list = byAssessment.get(row.assessment_id) ?? [];
        list.push({ student_id: row.student_id, score: Number(row.score) });
        byAssessment.set(row.assessment_id, list);
      }

      if (byAssessment.size === 0) {
        throw new Error("No valid grade rows found (missing assessment_id or student_id)");
      }

      let imported = 0;
      let failed = 0;
      for (const [assessmentId, rows] of byAssessment) {
        const result = await gradesApi.importGrades(assessmentId, rows);
        imported += result.imported_count;
        failed += result.error_count;
      }

      toast.success(`Imported ${imported} grades${failed > 0 ? ` (${failed} failed)` : ""}`);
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
