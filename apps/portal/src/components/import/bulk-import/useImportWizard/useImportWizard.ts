import { buildCsv } from '@/lib/csv/serializeCsv';
import { createCsvBlob } from '@/lib/exports/portal-export';
import { useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { validateBulkImport, type BulkImportValidationResult } from '@/lib/api/imports';
import { readExcelFile } from '@/lib/excel-utils';
import { safeLogger } from '@/lib/pii-safe-logger';
import { downloadBlob } from '@/lib/utils/download';
import {
  type Step,
  type EntityType,
  type FieldMapping,
  type ValidationResult,
  REQUIRED_FIELDS,
} from "../importTypes";
import {
  buildAutoMapping,
  mapRowsWithFieldMapping,
  downloadImportTemplate,
  buildErrorRows,
  createBulkImportUploadIntent,
} from "./helpers";
import { useImportOrganizationScope } from "./useImportOrganizationScope";
import { useBulkImportJob } from "./useBulkImportJob";
export function useImportWizard(onComplete?: () => void) {
  const [step, setStep] = useState<Step>("upload");
  const [entityType, setEntityType] = useState<EntityType>("students");
  const [file, setFile] = useState<File | null>(null);
  const [fileHash, setFileHash] = useState<string>("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<FieldMapping>({});
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const {
    organizationId,
    setOrganizationId,
    organizationOptions,
    organizationOptionsError,
    organizationSelectionError,
  } = useImportOrganizationScope();
  const [_progress, setProgress] = useState(0);
  const { toast } = useToast();
  const jobWorkflow = useBulkImportJob(onComplete);

  const downloadTemplate = () => {
    downloadImportTemplate(entityType, (title, description) =>
      toast({ title, description })
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    try {
      const { validateFile } = await import("@/lib/input-sanitization");
      const validation = validateFile(uploadedFile, {
        maxSize: 10 * 1024 * 1024,
        allowedTypes: [
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "text/csv",
        ],
      });
      if (!validation.valid) {
        toast({
          title: "Invalid file",
          description: validation.error || "File validation failed",
          variant: "destructive",
        });
        return;
      }
      if (!navigator.onLine) {
        toast({
          title: "Offline",
          description: "You're offline. Please check your connection and try again.",
          variant: "destructive",
        });
        return;
      }
      setIsProcessing(true);
      safeLogger.log("Parsing uploaded file:", uploadedFile.name);
      // Same exceljs reader the sibling ImportWizard uses (the xlsx wrapper was retired).
      const { data: jsonData } = await readExcelFile(uploadedFile);
      if (jsonData.length === 0) {
        throw new Error("No data rows found in file");
      }
      const arrayBuffer = await uploadedFile.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
      const detectedHeaders = Object.keys(jsonData[0] as Record<string, unknown>);
      const autoMapping = buildAutoMapping(entityType, detectedHeaders);
      setFile(uploadedFile);
      setFileHash(createBulkImportUploadIntent(hash));
      setHeaders(detectedHeaders);
      setRows(jsonData as Record<string, unknown>[]);
      setMapping(autoMapping);
      setStep("map-preview");
      setIsProcessing(false);
      safeLogger.logMetrics({
        action: 'file_parsed',
        rows: jsonData.length,
        headers: detectedHeaders.length,
      });
    } catch (error: unknown) {
      safeLogger.error("File upload error:", error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  const handleValidate = async () => {
    if (organizationSelectionError) {
      toast({
        title: "Organization scope unavailable",
        description: organizationSelectionError,
        variant: "destructive",
      });
      return;
    }
    const missingFields = REQUIRED_FIELDS[entityType].filter((f) => !mapping[f]);
    if (missingFields.length > 0) {
      toast({
        title: "Missing required fields",
        description: `Please map: ${missingFields.join(", ")}`,
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    setProgress(0);

    try {
      safeLogger.log("Starting validation for", rows.length, "rows");

      const mappedRows = mapRowsWithFieldMapping(rows, mapping);

      const data = await validateBulkImport({
        entityType,
        rows: mappedRows,
        organizationId,
      });

      setValidationResult(data as BulkImportValidationResult);
      setStep("validate");
      setProgress(100);

      safeLogger.logMetrics({
        action: "validation_complete",
        total: data.totalRows,
        valid: data.validRows,
        invalid: data.invalidRows,
      });

      if (data.valid) {
        toast({
          title: "Validation passed",
          description: `${data.validRows} rows ready to import`,
        });
      } else {
        toast({
          title: "Validation errors found",
          description: `${data.invalidRows} rows have errors`,
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
      safeLogger.error("Validation error:", error);
      toast({
        title: "Validation failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadErrorsCSV = () => {
    if (!validationResult) return;
    const errorRows = buildErrorRows(validationResult, rows);
    if (!errorRows) return;
    const csv = buildCsv(errorRows, { quote: 'always', lineEnding: '\n' });

    const blob = createCsvBlob(csv, {}, 'text/csv;charset=utf-8;');
    downloadBlob(blob, `import_errors_${entityType}_${Date.now()}.csv`);

    toast({
      title: "Errors-only CSV downloaded",
      description: "Fix the _ERROR column issues and re-upload this file",
    });
  };

  const handleCommit = async () => {
    if (!validationResult?.valid) return;

    setIsProcessing(true);
    setProgress(0);

    try {
      safeLogger.log("Starting import commit for", validationResult.validRows, "rows");

      const mappedRows = mapRowsWithFieldMapping(rows, mapping);

      const result = await jobWorkflow.startImportJob({
        entityType,
        rows: mappedRows,
        idempotencyKey: fileHash,
        mapping,
        organizationId,
        ...(file?.name ? { fileName: file.name } : {}),
      });

      setProgress(100);

      safeLogger.logMetrics({
        action: "import_queued",
        rows: result.totalRows,
      });
    } catch (error: unknown) {
      safeLogger.error("Import error:", error);
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    step,
    setStep,
    entityType,
    setEntityType,
    file,
    headers,
    rows,
    mapping,
    setMapping,
    validationResult,
    organizationId,
    setOrganizationId,
    organizationOptions,
    organizationOptionsError,
    isProcessing: isProcessing || jobWorkflow.isJobProcessing,
    importJob: jobWorkflow.importJob,
    cancelImportJob: jobWorkflow.cancelImportJob,
    retryImportJob: jobWorkflow.retryImportJob,
    downloadTemplate,
    handleFileUpload,
    handleValidate,
    handleCommit,
    downloadErrorsCSV,
  };
}
