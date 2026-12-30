/**
 * Custom hook encapsulating all ImportWizard state and logic.
 */

import { useState } from "react";
import { readExcelFile, exportTemplateToExcel } from "@/lib/excel-utils";
import { useToast } from "@/hooks/useToast";
import type {
  Step,
  ImportWizardProps,
  ValidationError,
  ImportResult,
  ImportWizardState,
  ImportWizardActions,
} from "./ImportWizard.types";
import {
  detectImportMapping,
  mapValidImportRows,
  skippedCanonicalOptionalFields,
  toImportRowError,
} from "./import-mapping-helper";

export function useImportWizard(
  props: Pick<
    ImportWizardProps,
    | "title"
    | "requiredFields"
    | "optionalFields"
    | "fieldAliases"
    | "templateData"
    | "onImport"
    | "onComplete"
    | "dataCleaners"
  >
): ImportWizardState & ImportWizardActions {
  const {
    title,
    requiredFields,
    optionalFields = [],
    fieldAliases = {},
    templateData = [],
    onImport,
    onComplete,
    dataCleaners = {},
  } = props;

  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [editedRows, setEditedRows] = useState<Record<string, unknown>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const { toast } = useToast();

  const cleanData = (data: unknown[]): Record<string, unknown>[] => {
    return data.map((row) => {
      let cleaned: Record<string, unknown> = {};
      Object.entries(row as Record<string, unknown>).forEach(([key, value]) => {
        let cleanedValue = value;
        if (typeof value === "string") {
          cleanedValue = value.trim();
        }
        if (dataCleaners[key]) {
          cleanedValue = dataCleaners[key](cleanedValue);
        }
        cleaned = { ...cleaned, [key]: cleanedValue };
      });
      return cleaned;
    });
  };

  const reportDownloadFailure = (title: string, error: unknown) =>
    toast({ title, description: error instanceof Error ? error.message : "Unknown error", variant: "destructive" });

  const downloadTemplate = async () => {
    const allFields = [...requiredFields, ...optionalFields];
    const templateRows =
      templateData.length > 0
        ? templateData
        : [
            allFields.reduce((acc, field) => {
              return { ...acc, [field]: `Sample ${field.replace(/_/g, ' ')}` };
            }, {} as Record<string, string>),
          ];

    try {
      await exportTemplateToExcel(
        templateRows,
        `${title.replace(/\s+/g, "_")}_Template`,
        "Template"
      );

      toast({
        title: "Template downloaded",
        description: "Fill in the template and upload it to import data",
      });
    } catch (error) {
      reportDownloadFailure("Template download failed", error);
    }
  };

  const handleFileUpload = async (uploadedFile: File) => {
    if (!uploadedFile) return;

    try {
      const result = await readExcelFile(uploadedFile);
      const jsonData = result.data;

      if (jsonData.length === 0) {
        toast({
          title: "Empty file",
          description: "The uploaded file contains no data rows.",
          variant: "destructive",
        });
        return;
      }

      const cleanedData = cleanData(jsonData);
      const detectedHeaders = Object.keys(cleanedData[0] || {});
      const autoMapping = detectImportMapping(
        detectedHeaders,
        requiredFields,
        optionalFields,
        fieldAliases,
      );

      setFile(uploadedFile);
      setRows(cleanedData as Record<string, unknown>[]);
      setEditedRows(cleanedData as Record<string, unknown>[]);
      setHeaders(detectedHeaders);
      setMapping(autoMapping);
      setStep("map");
    } catch {
      toast({
        title: "Import failed",
        description: "Could not parse the file. Please check the format.",
        variant: "destructive",
      });
    }
  };

  const handleMappingNext = () => {
    const missingFields = requiredFields.filter((field) => !mapping[field]);

    if (missingFields.length > 0) {
      toast({
        title: "Missing required fields",
        description: `Please map: ${missingFields.join(", ")}`,
        variant: "destructive",
      });
      return;
    }

    const skippedCanonicalOptional = skippedCanonicalOptionalFields(
      headers,
      optionalFields,
      mapping,
    );
    if (skippedCanonicalOptional.length > 0) {
      toast({
        title: "Known columns were skipped",
        description: `Map or remove: ${skippedCanonicalOptional.join(", ")}`,
        variant: "destructive",
      });
      return;
    }

    setStep("preview");
  };

  const updateRowValue = (rowIndex: number, field: string, value: unknown) => {
    const headerName = mapping[field];
    const updated = editedRows.map((row, index) =>
      index === rowIndex && headerName ? { ...row, [headerName]: value } : row
    );
    setEditedRows(updated);
  };

  const handleValidate = () => {
    const errors: ValidationError[] = [];

    editedRows.forEach((row, index) => {
      const rowErrors: string[] = [];
      requiredFields.forEach((field) => {
        const headerName = mapping[field];
        const value = row[headerName];
        if (!value || value.toString().trim() === "") {
          rowErrors.push(`Missing ${field}`);
        }
      });

      if (rowErrors.length > 0) {
        errors.push({
          row: index + 2,
          errors: rowErrors,
          data: row,
        });
      }
    });

    setValidationErrors(errors);
    setStep("validate");
  };

  const handleImport = async () => {
    // Importers consume `_rowNumber` and strip/ignore it at their DTO boundary.
    // Filtering must never renumber a later backend error.
    const validRows = mapValidImportRows(
      editedRows,
      mapping,
      new Set(validationErrors.map((error) => error.row)),
    );

    try {
      const result = await onImport(validRows);
      setImportResult({ ...result, errors: result.errors?.map(toImportRowError) });
      setStep("complete");

      const hasFailures = result.failed > 0;
      toast({
        title: hasFailures ? "Import completed with errors" : "Import complete",
        description: hasFailures
          ? `${result.success} imported, ${result.failed} failed. Review the row errors before closing.`
          : `${result.success} records imported successfully.`,
        ...(hasFailures && { variant: "destructive" as const }),
      });

      if (!hasFailures) onComplete?.();
    } catch (error) {
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const downloadErrors = async () => {
    const errorData = validationErrors.map((e) => ({
      Row: e.row,
      Errors: e.errors.join("; "),
      ...e.data,
    }));

    try {
      await exportTemplateToExcel(
        errorData,
        `${title.replace(/\s+/g, "_")}_Import_Errors`,
        "Errors"
      );

      toast({
        title: "Error report downloaded",
        description: `${validationErrors.length} rows with errors exported`,
      });
    } catch (error) {
      reportDownloadFailure("Error report download failed", error);
    }
  };

  const resetWizard = () => {
    setStep("upload");
    setFile(null);
    setRows([]);
    setEditedRows([]);
    setHeaders([]);
    setMapping({});
    setValidationErrors([]);
    setImportResult(null);
  };

  return {
    step,
    file,
    rows,
    editedRows,
    headers,
    mapping,
    validationErrors,
    importResult,
    setStep,
    setMapping,
    handleFileUpload,
    handleMappingNext,
    updateRowValue,
    handleValidate,
    handleImport,
    downloadTemplate,
    downloadErrors,
    resetWizard,
  };
}
