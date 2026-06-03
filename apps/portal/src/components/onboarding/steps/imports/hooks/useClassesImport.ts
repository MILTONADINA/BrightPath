import { useState, useRef } from "react";

import {
  getClassImportContext,
  getProgramsForClassImport,
  getProgramForClass,
  checkDuplicateClassName,
  getAcademicYearByName,
  getTeacherByEmail,
  createClassSection,
} from "@/lib/api/classes-import";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { exportAOAToExcel } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";
import { prodConsole } from "@/lib/production-logger";
import { validateRow, parseCSV, parseExcel } from "./classesImportParsers";
import type { ParsedClass, ValidationError, ImportResult } from "./classesImportTypes";

export type { ValidationError, ParsedClass, ImportResult } from "./classesImportTypes";

export function useClassesImport(correlationId: string, onComplete: () => void) {
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedClass[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    const data = [
      ["name", "program", "capacity", "academic_year", "class_teacher_email"],
      ["Form 1A", "Form 1", 40, "2024", "alice.j@example.com"],
      ["Form 2B", "Form 2", 38, "2024", "bob.w@example.com"],
      ["Form 3C", "Form 3", 35, "2024", ""],
    ];

    if (format === "xlsx") {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Classes");

      ws.addRow(data[0]);
      data.slice(1).forEach(row => ws.addRow(row));

      try {
        const { profile } = await getClassImportContext();
        const programs = await getProgramsForClassImport(profile.tenant_id);

        if (programs && programs.length > 0) {
          const programNames = programs.map(p => p.name).join(",");
          if (programNames.length < 250) {
            for (let i = 2; i <= 100; i++) {
              ws.getCell(`B${i}`).dataValidation = {
                type: "list",
                allowBlank: false,
                formulae: [`"${programNames}"`],
                showErrorMessage: true,
                errorTitle: "Invalid Program",
                error: "Select from available programs"
              };
            }
          }
        }
      } catch (error) {
        prodConsole.warn("Could not add program dropdown:", error);
      }

      await exportAOAToExcel(data, "classes_template", "Classes");
    } else {
      const csv = data.map((row) => row.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "classes_template.csv");
    }
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setParsedData([]);
    setValidationErrors([]);
    setImportResult(null);

    try {
      await Analytics.trackImportValidationStarted("classes", correlationId);

      let parsed: ParsedClass[];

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
          "classes",
          parsed.length,
          correlationId
        );
        toast({
          title: "Validation Successful",
          description: `${parsed.length} classes ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed(
          "classes",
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

  const handleImport = async () => {
    if (validationErrors.length > 0) {
      toast({
        title: "Cannot Import",
        description: "Please fix validation errors first",
        variant: "destructive",
      });
      return;
    }

    setIsImporting(true);
    setProgress(0);

    try {
      const { profile } = await getClassImportContext();

      const result: ImportResult = {
        total: parsedData.length,
        successful: 0,
        failed: 0,
        errors: [],
      };

      for (let i = 0; i < parsedData.length; i++) {
        const classData = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          const programResult = await getProgramForClass(classData.program, profile.school_id);

          if (!programResult) {
            result.errors.push({
              row: classData.row,
              field: "program",
              message: "Program not found",
              value: classData.program,
            });
            result.failed++;
            continue;
          }

          const programId = programResult.id;

          const existingClass = await checkDuplicateClassName(classData.name, programId);

          if (existingClass) {
            result.errors.push({
              row: classData.row,
              field: "name",
              message: "Duplicate class name",
              value: classData.name,
            });
            result.failed++;
            continue;
          }

          let academicYearId: string | null = null;
          if (classData.academic_year) {
            const yearData = await getAcademicYearByName(classData.academic_year, profile.tenant_id);
            academicYearId = yearData?.id || null;
          }

          let classTeacherId: string | null = null;
          if (classData.class_teacher_email && classData.class_teacher_email.trim()) {
            const teacherData = await getTeacherByEmail(classData.class_teacher_email, profile.tenant_id);
            classTeacherId = teacherData?.id || null;
          }

          await createClassSection({
            name: classData.name,
            program_id: programId,
            capacity: classData.capacity ? Number(classData.capacity) : null,
            academic_year_id: academicYearId,
            class_teacher_id: classTeacherId,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          });

          result.successful++;
        } catch (error: unknown) {
          result.errors.push({
            row: classData.row,
            field: "import",
            message: error instanceof Error ? error.message : String(error),
          });
          result.failed++;
        }
      }

      setImportResult(result);

      await Analytics.trackImportCommitted(
        "classes",
        result.successful,
        result.failed,
        correlationId
      );

      if (result.successful > 0) {
        toast({
          title: "Import Complete",
          description: `Successfully imported ${result.successful} classes`,
        });
        onComplete();
      }
    } catch (error: unknown) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
      setProgress(0);
    }
  };

  return {
    isValidating,
    isImporting,
    parsedData,
    validationErrors,
    importResult,
    progress,
    fileInputRef,
    downloadTemplate,
    handleFileUpload,
    handleImport,
  };
}
