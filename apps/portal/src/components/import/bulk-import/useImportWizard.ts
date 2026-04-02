import { useState } from "react";
import { useToast } from "@/hooks/useToast";
import {
  bulkImportValidate,
  bulkImportExecute,
  type BulkImportValidateResult,
  type BulkImportExecuteResult,
} from "@/lib/services/edgeFunctionService";
import {
  getCurrentUserForImport,
  getTenantIdForUser,
  acquireImportLock,
  releaseImportLock,
} from "@/lib/api/imports";
import { secureReadFile, secureSheetToJson } from "@/lib/xlsx-secure-wrapper";
import { safeLogger } from "@/lib/pii-safe-logger";
import { downloadBlob } from "@/lib/utils/download";
import {
  type Step,
  type EntityType,
  type FieldMapping,
  type ValidationResult,
  REQUIRED_FIELDS,
  OPTIONAL_FIELDS,
  FIELD_ALIASES,
} from "./importTypes";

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
  const [_progress, setProgress] = useState(0);
  const { toast } = useToast();

  const downloadTemplate = () => {
    const templates = {
      students:
        "full_name,admission_number,email,phone,date_of_birth,gender,guardian_name,guardian_phone,guardian_email,guardian_relationship\nJohn Doe,STU2025001,john@example.com,+254712345678,2010-01-15,male,Jane Doe,+254723456789,jane@example.com,Mother",
      staff:
        "full_name,role,email,phone,department_name,hire_date\nJohn Smith,teacher,john@school.com,+254712345678,Mathematics,2025-01-01",
    };

    const blob = new Blob([templates[entityType]], { type: "text/csv" });
    downloadBlob(blob, `${entityType}_import_template.csv`);
    toast({
      title: "Template downloaded",
      description: `${entityType} template ready to use`,
    });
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

      const workbook = await secureReadFile(uploadedFile, {
        cellDates: true,
        raw: false,
      });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = secureSheetToJson(worksheet, {
        defval: "",
        raw: false,
        dateNF: "yyyy-mm-dd",
      });

      if (jsonData.length === 0) {
        throw new Error("No data rows found in file");
      }

      // Generate file hash for idempotency
      const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hash = hashArray
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      const detectedHeaders = Object.keys(jsonData[0] as Record<string, unknown>);
      const autoMapping: FieldMapping = {};

      const allFields = [
        ...REQUIRED_FIELDS[entityType],
        ...OPTIONAL_FIELDS[entityType],
      ];
      allFields.forEach((field) => {
        const normalized = field.toLowerCase().replace(/_/g, " ");
        const match = detectedHeaders.find((h) => {
          const hNorm = h.toLowerCase();
          if (hNorm === normalized || hNorm.replace(/\s+/g, "_") === field) return true;
          return FIELD_ALIASES[field]?.some((alias) => hNorm === alias.toLowerCase());
        });
        if (match) autoMapping[field] = match;
      });

      setFile(uploadedFile);
      setFileHash(hash);
      setHeaders(detectedHeaders);
      setRows(jsonData as Record<string, unknown>[]);
      setMapping(autoMapping);
      setStep("map-preview");
      setIsProcessing(false);

      safeLogger.logMetrics({
        action: "file_parsed",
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

      const mappedRows = rows.map((row) => {
        const mapped: Record<string, unknown> = {};
        Object.entries(mapping).forEach(([target, source]) => {
          mapped[target] = row[source];
        });
        return mapped;
      });

      const data = await bulkImportValidate({
        entityType,
        rows: mappedRows,
        isDryRun: true,
      });

      setValidationResult(data as BulkImportValidateResult);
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
    if (!validationResult || validationResult.errors.length === 0) return;

    const errorRowNums = new Set(validationResult.errors.map((e) => e.row));
    const failedRows = rows.filter((_, idx) => errorRowNums.has(idx + 2));

    const errorMap = new Map<number, typeof validationResult.errors>();
    validationResult.errors.forEach((err) => {
      if (!errorMap.has(err.row)) errorMap.set(err.row, []);
      errorMap.get(err.row)!.push(err);
    });

    const csvRows = failedRows.map((row, idx) => {
      const rowNum = Array.from(errorRowNums)[idx];
      const errors = errorMap.get(rowNum) || [];
      const errorDesc = errors.map((e) => `${e.field}: ${e.message}`).join("; ");
      return { _ERROR: errorDesc, ...row };
    });

    const csvHeaders = Object.keys(csvRows[0]).join(",");
    const csvData = csvRows
      .map((r) =>
        Object.values(r)
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    const csv = `${csvHeaders}\n${csvData}`;

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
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

      const user = await getCurrentUserForImport();
      if (!user) throw new Error("Not authenticated");

      const tenantId = await getTenantIdForUser(user.id);
      if (!tenantId) throw new Error("Tenant ID not found");

      const lockResult = await acquireImportLock(tenantId, entityType, user.id);
      if (!lockResult?.success) {
        throw new Error(lockResult?.error || "Unable to acquire import lock");
      }

      const mappedRows = rows.map((row) => {
        const mapped: Record<string, unknown> = {};
        Object.entries(mapping).forEach(([target, source]) => {
          mapped[target] = row[source];
        });
        return mapped;
      });

      const data = await bulkImportExecute({
        entityType,
        rows: mappedRows,
        idempotencyKey: fileHash,
        mapping,
      });

      setProgress(100);

      const result = data as BulkImportExecuteResult;

      safeLogger.logMetrics({
        action: "import_complete",
        created: result.created,
        updated: result.updated,
        failed: result.failed,
      });

      await releaseImportLock(tenantId, entityType, user.id);

      if (result.success) {
        toast({
          title: "Import complete",
          description: `${result.created} created, ${result.updated} updated${
            result.failed > 0 ? `, ${result.failed} failed` : ""
          }`,
        });
        onComplete?.();
      } else {
        toast({
          title: "Import completed with errors",
          description: `${result.failed} rows failed. Download error report for details.`,
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
      safeLogger.error("Import error:", error);
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });

      try {
        const user = await getCurrentUserForImport();
        if (user) {
          const tenantId = await getTenantIdForUser(user.id);
          if (tenantId) {
            await releaseImportLock(tenantId, entityType, user.id);
          }
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error releasing import lock:", error);
      }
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
    isProcessing,
    downloadTemplate,
    handleFileUpload,
    handleValidate,
    handleCommit,
    downloadErrorsCSV,
  };
}
