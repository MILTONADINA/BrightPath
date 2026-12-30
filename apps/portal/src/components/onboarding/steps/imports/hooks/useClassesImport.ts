import { useState, useRef } from "react";
import { createCsvBlob } from '@/lib/exports/portal-export';

import {
  getClassImportContext,
  getProgramsForClassImport,
} from "@/lib/api/classes-import";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { downloadWorkbook } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";
import { buildCsv } from '@/lib/csv/serializeCsv';
import { prodConsole } from "@/lib/production-logger";
import { validateRow, parseCSV, parseExcel } from "./classesImportParsers";
import { importClassRow } from "./classesImportRunner";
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
    try {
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
          const programs = await getProgramsForClassImport(
            profile.organization_id ?? profile.school_id,
          );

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

        await downloadWorkbook(workbook, "classes_template.xlsx");
      } else {
        const csv = buildCsv(data, { lineEnding: '\n' });
        const blob = createCsvBlob(csv);
        downloadBlob(blob, "classes_template.csv");
      }
    } catch (error: unknown) {
      toast({ title: "Download failed", description: error instanceof Error ? error.message : "Failed to download template", variant: "destructive" });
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
          await importClassRow(classData, profile, result);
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
