/**
 * 3-Step Bulk Import Wizard: Upload → Map & Preview → Validate & Commit
 * Implements row-level validation, idempotency, dedup, and error CSV download
 */

import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import {
  secureReadFile,
  secureSheetToJson,
  utils,
} from "@/lib/xlsx-secure-wrapper";
import { safeLogger } from "@/lib/pii-safe-logger";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { downloadBlob } from "@/lib/utils/download";
import { Box } from "@mui/material";

type Step = "upload" | "map-preview" | "validate";
type EntityType = "students" | "staff";

interface FieldMapping {
  [targetField: string]: string; // target -> source column name
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: unknown;
}

interface ValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: ValidationError[];
  duplicates: Array<{ row: number; type: string; key: string }>;
  warnings: Array<{ row: number; message: string }>;
}

interface BulkImportWizardProps {
  onComplete?: () => void;
}

export function BulkImportWizard({ onComplete }: BulkImportWizardProps) {
  const [step, setStep] = useState<Step>("upload");
  const [entityType, setEntityType] = useState<EntityType>("students");
  const [file, setFile] = useState<File | null>(null);
  const [fileHash, setFileHash] = useState<string>("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<FieldMapping>({});
  const [validationResult, setValidationResult] =
    useState<ValidationResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [_progress, setProgress] = useState(0);
  const { toast } = useToast();

  const requiredFields: Record<EntityType, string[]> = {
    students: ["full_name", "admission_number"],
    staff: ["full_name", "role"],
  };

  const optionalFields: Record<EntityType, string[]> = {
    students: [
      "email",
      "phone",
      "date_of_birth",
      "gender",
      "guardian_name",
      "guardian_phone",
      "guardian_email",
    ],
    staff: ["email", "phone", "department_name", "hire_date"],
  };

  const fieldAliases: Record<string, string[]> = {
    full_name: ["name", "student name", "staff name"],
    admission_number: ["admission no", "adm no", "student id"],
    date_of_birth: ["dob", "birth date"],
    guardian_name: ["parent name", "guardian", "parent"],
    guardian_phone: ["parent phone", "guardian contact"],
    guardian_email: ["parent email"],
    department_name: ["department", "dept"],
  };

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
      // Validate file before processing
      const { validateFile } = await import("@/lib/input-sanitization");
      const validation = validateFile(uploadedFile, {
        maxSize: 10 * 1024 * 1024, // 10MB for import files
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

      // Check if offline
      if (!navigator.onLine) {
        toast({
          title: "Offline",
          description:
            "You're offline. Please check your connection and try again.",
          variant: "destructive",
        });
        return;
      }

      setIsProcessing(true);
      safeLogger.log("Parsing uploaded file:", uploadedFile.name);

      // Read file using secure wrapper (protects against prototype pollution and ReDoS)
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

      const detectedHeaders = Object.keys(
        jsonData[0] as Record<string, unknown>
      );
      const autoMapping: FieldMapping = {};

      // Auto-detect mapping
      const allFields = [
        ...requiredFields[entityType],
        ...optionalFields[entityType],
      ];
      allFields.forEach((field) => {
        const normalized = field.toLowerCase().replace(/_/g, " ");
        const match = detectedHeaders.find((h) => {
          const hNorm = h.toLowerCase();
          if (hNorm === normalized || hNorm.replace(/\s+/g, "_") === field)
            return true;
          return fieldAliases[field]?.some(
            (alias) => hNorm === alias.toLowerCase()
          );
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
    const missingFields = requiredFields[entityType].filter((f) => !mapping[f]);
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

      // Map rows to target schema
      const mappedRows = rows.map((row) => {
        const mapped: Record<string, unknown> = {};
        Object.entries(mapping).forEach(([target, source]) => {
          mapped[target] = row[source];
        });
        return mapped;
      });

      // Call edge function for validation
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

    // Create enhanced error CSV with original row data for easy fixing
    const errorRowNums = new Set(validationResult.errors.map((e) => e.row));
    const failedRows = rows.filter((_, idx) => errorRowNums.has(idx + 2)); // +2 for header and 0-index

    const errorMap = new Map<number, ValidationError[]>();
    validationResult.errors.forEach((err) => {
      if (!errorMap.has(err.row)) errorMap.set(err.row, []);
      errorMap.get(err.row)!.push(err);
    });

    const csvRows = failedRows.map((row, idx) => {
      const rowNum = Array.from(errorRowNums)[idx];
      const errors = errorMap.get(rowNum) || [];
      const errorDesc = errors
        .map((e) => `${e.field}: ${e.message}`)
        .join("; ");

      // Include original data + error column
      return {
        _ERROR: errorDesc,
        ...row,
      };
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
      safeLogger.log(
        "Starting import commit for",
        validationResult.validRows,
        "rows"
      );

      // Get user context
      const user = await getCurrentUserForImport();
      if (!user) throw new Error("Not authenticated");

      const tenantId = await getTenantIdForUser(user.id);
      if (!tenantId) throw new Error("Tenant ID not found");

      // Try to acquire import lock
      const lockResult = await acquireImportLock(tenantId, entityType, user.id);
      if (!lockResult?.success) {
        throw new Error(lockResult?.error || "Unable to acquire import lock");
      }

      // Map rows to target schema
      const mappedRows = rows.map((row) => {
        const mapped: Record<string, unknown> = {};
        Object.entries(mapping).forEach(([target, source]) => {
          mapped[target] = row[source];
        });
        return mapped;
      });

      // Call edge function for execution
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

      // Release lock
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

      // Release lock on error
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

  const stepProgress = { upload: 25, "map-preview": 50, validate: 75 };

  return (
    <FeatureGate featureKey="bulk_operations">
      <Card sx={{ width: '100%' }}>
        <CardHeader>
          <CardTitle>Bulk Import</CardTitle>
          <CardDescription>
            Upload → Map & Preview → Validate & Commit
          </CardDescription>
          <Progress
            value={stepProgress[step] + (isProcessing ? 25 : 0)}
            sx={{ mt: 2 }}
          />
        </CardHeader>

        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Step 1: Upload */}
          {step === "upload" && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Label>Entity Type</Label>
                <Select
                  value={entityType}
                  onValueChange={(v) => setEntityType(v as EntityType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="students">Students</SelectItem>
                    <SelectItem value="staff">Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Box sx={{ border: '2px dashed', borderColor: 'divider', borderRadius: 2, p: 6, textAlign: 'center' }}>
                <UploadIcon sx={{ mx: 'auto', height: 48, width: 48, color: 'text.secondary', mb: 2 }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                  Upload CSV or Excel file
                </Box>
                <Input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileUpload}
                  sx={{ display: 'none' }}
                  id="file-upload"
                />
                <label htmlFor="file-upload">
                  <Button asChild disabled={isProcessing}>
                    <span>Choose file</span>
                  </Button>
                </label>
              </Box>

              <Button
                variant="outline"
                onClick={downloadTemplate}
                sx={{ width: '100%' }}
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Download Template
              </Button>
            </Box>
          )}

          {/* Step 2: Map & Preview */}
          {step === "map-preview" && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  Map columns ({rows.length} rows detected)
                </Box>
                {file && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{file.name}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {requiredFields[entityType].map((field) => (
                  <Box key={field} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: 160 }}>{field} *</Box>
                    <ArrowForwardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Select
                      value={mapping[field] || ""}
                      onValueChange={(v) =>
                        setMapping({ ...mapping, [field]: v })
                      }
                    >
                      <SelectTrigger sx={{ flex: 1 }}>
                        <SelectValue placeholder="-- Select column --" />
                      </SelectTrigger>
                      <SelectContent>
                        {headers.map((h) => (
                          <SelectItem key={h} value={h}>
                            {h}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>
                ))}
              </Box>

              <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>
                  Preview (first 5 rows)
                </Box>
                <ScrollArea sx={{ height: 192 }}>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {requiredFields[entityType].map((f) => (
                          <TableHead key={f}>{f}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.slice(0, 5).map((row, idx) => (
                        <TableRow key={idx}>
                          {requiredFields[entityType].map((f) => (
                            <TableCell key={f}>
                              {mapping[f]
                                ? String(row[mapping[f]] ?? "-")
                                : "-"}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </Box>

              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button variant="outline" onClick={() => setStep("upload")}>
                  Back
                </Button>
                <Button onClick={handleValidate} disabled={isProcessing}>
                  Next: Validate
                </Button>
              </Box>
            </Box>
          )}

          {/* Step 3: Validate */}
          {step === "validate" && validationResult && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>Validation results</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {validationResult.validRows} valid,{" "}
                    {validationResult.invalidRows} errors
                  </Box>
                </div>
                {validationResult.errors.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadErrorsCSV}
                  >
                    <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Download errors
                  </Button>
                )}
              </Box>

              {validationResult.valid ? (
                <Alert sx={{ borderColor: 'success.main', bgcolor: 'success.light' }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <AlertDescription>
                    All rows valid. Ready to import.
                  </AlertDescription>
                </Alert>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <ScrollArea sx={{ height: 192, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                    {validationResult.errors.slice(0, 20).map((err, idx) => (
                      <Box
                        key={idx}
                        sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, py: 0.5, fontSize: '0.875rem' }}
                      >
                        <CancelIcon sx={{ height: 16, width: 16, color: 'error.main', mt: 0.25 }} />
                        <span>
                          Row {err.row}: {err.field} - {err.message}
                        </span>
                      </Box>
                    ))}
                    {validationResult.errors.length > 20 && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                        ... and {validationResult.errors.length - 20} more
                        errors
                      </Box>
                    )}
                  </ScrollArea>

                  {validationResult.warnings.length > 0 && (
                    <Alert>
                      <WarningIcon sx={{ height: 16, width: 16 }} />
                      <AlertDescription>
                        {validationResult.warnings.length} warnings (will update
                        existing records)
                      </AlertDescription>
                    </Alert>
                  )}
                </Box>
              )}

              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button
                  variant="outline"
                  onClick={() => setStep("map-preview")}
                >
                  Back
                </Button>
                <Button
                  onClick={handleCommit}
                  disabled={!validationResult.valid || isProcessing}
                >
                  Commit Import
                </Button>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </FeatureGate>
  );
}
