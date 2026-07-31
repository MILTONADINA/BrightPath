/**
 * Custom hook encapsulating all ImportWizard state and logic.
 */

import { useState } from "react";
import { readExcelFile, exportToExcel } from "@/lib/excel-utils";
import { useToast } from "@/hooks/useToast";
import type {
  Step,
  ImportWizardProps,
  ValidationError,
  ImportResult,
  ImportWizardState,
  ImportWizardActions,
} from "./ImportWizard.types";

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

  const normalizeHeader = (h: string): string => {
    return h.toLowerCase().replace(/\W+/g, "_").trim();
  };

  const findBestMatch = (header: string): string | null => {
    const normalized = normalizeHeader(header);
    if (requiredFields.includes(normalized)) return normalized;
    for (const [field, aliases] of Object.entries(fieldAliases)) {
      if (aliases.some((alias) => normalizeHeader(alias) === normalized)) {
        return field;
      }
    }
    return null;
  };

  const cleanData = (data: unknown[]): Record<string, unknown>[] => {
    return data.map((row) => {
      const cleaned: Record<string, unknown> = {};
      Object.entries(row as Record<string, unknown>).forEach(([key, value]) => {
        let cleanedValue = value;
        if (typeof value === "string") {
          cleanedValue = value.trim();
        }
        if (dataCleaners[key]) {
          cleanedValue = dataCleaners[key](cleanedValue);
        }
        cleaned[key] = cleanedValue;
      });
      return cleaned;
    });
  };

  const downloadTemplate = async () => {
    const allFields = [...requiredFields, ...optionalFields];
    const templateRows =
      templateData.length > 0
        ? templateData
        : [
            allFields.reduce((acc, field) => {
              acc[field] = `Sample ${field.replace(/_/g, " ")}`;
              return acc;
            }, {} as Record<string, string>),
          ];

    await exportToExcel(
      templateRows,
      `${title.replace(/\s+/g, "_")}_Template`,
      "Template"
    );

    toast({
      title: "Template downloaded",
      description: "Fill in the template and upload it to import data",
    });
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
      const autoMapping: Record<string, string> = {};

      detectedHeaders.forEach((header) => {
        const match = findBestMatch(header);
        if (match) {
          autoMapping[match] = header;
        }
      });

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

    setStep("preview");
  };

  const updateRowValue = (rowIndex: number, field: string, value: unknown) => {
    const updated = [...editedRows];
    const headerName = mapping[field];
    if (headerName) {
      updated[rowIndex][headerName] = value;
    }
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
    const validRows = editedRows
      .filter((_, idx) => !validationErrors.some((e) => e.row === idx + 2))
      .map((row) => {
        const mapped: Record<string, unknown> = {};
        Object.entries(mapping).forEach(([field, headerName]) => {
          mapped[field] = row[headerName];
        });
        return mapped;
      });

    try {
      const result = await onImport(validRows);
      setImportResult(result);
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

    await exportToExcel(
      errorData,
      `${title.replace(/\s+/g, "_")}_Import_Errors`,
      "Errors"
    );

    toast({
      title: "Error report downloaded",
      description: `${validationErrors.length} rows with errors exported`,
    });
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
