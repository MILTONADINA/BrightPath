/**
 * 4-step import wizard: Upload → Map → Preview/Edit → Validate → Import
 * Supports CSV, TSV, XLSX with auto-detection, data cleaning, and row-level validation
 */

import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import ErrorIcon from "@mui/icons-material/Error";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { readExcelFile, exportToExcel } from "@/lib/excel-utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";

type Step = "upload" | "map" | "preview" | "validate" | "complete";

interface ImportWizardProps {
  title: string;
  description: string;
  requiredFields: string[];
  optionalFields?: string[];
  fieldAliases?: Record<string, string[]>;
  templateData?: Record<string, unknown>[];
  onImport: (
    data: unknown[]
  ) => Promise<{ success: number; failed: number; errors?: unknown[] }>;
  onComplete?: () => void;
  dataCleaners?: Record<string, (value: unknown) => unknown>;
}

export function ImportWizard({
  title,
  description,
  requiredFields,
  optionalFields = [],
  fieldAliases = {},
  templateData = [],
  onImport,
  onComplete,
  dataCleaners = {},
}: ImportWizardProps) {
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [editedRows, setEditedRows] = useState<Record<string, unknown>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<
    Array<{ row: number; errors: string[]; data: Record<string, unknown> }>
  >([]);
  const [importResult, setImportResult] = useState<{
    success: number;
    failed: number;
  } | null>(null);
  const { toast } = useToast();

  const normalizeHeader = (h: string): string => {
    return h.toLowerCase().replace(/\W+/g, "_").trim();
  };

  const findBestMatch = (header: string): string | null => {
    const normalized = normalizeHeader(header);

    // Direct match
    if (requiredFields.includes(normalized)) return normalized;

    // Check aliases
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

        // Trim strings
        if (typeof value === "string") {
          cleanedValue = value.trim();
        }

        // Apply custom cleaners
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

  const handleFileUpload = async (file: File) => {
    if (!file) return;

    try {
      const result = await readExcelFile(file);
      const jsonData = result.data;

      if (jsonData.length === 0) {
        toast({
          title: "Empty file",
          description: "The uploaded file contains no data rows.",
          variant: "destructive",
        });
        return;
      }

      // Clean data
      const cleanedData = cleanData(jsonData);

      const detectedHeaders = Object.keys(cleanedData[0] || {});
      const autoMapping: Record<string, string> = {};

      // Auto-detect mapping
      detectedHeaders.forEach((header) => {
        const match = findBestMatch(header);
        if (match) {
          autoMapping[match] = header;
        }
      });

      setFile(file);
      setRows(cleanedData as Record<string, unknown>[]);
      setEditedRows(cleanedData as Record<string, unknown>[]);
      setHeaders(detectedHeaders);
      setMapping(autoMapping);
      setStep("map");
    } catch (error) {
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
    const errors: Array<{
      row: number;
      errors: string[];
      data: Record<string, unknown>;
    }> = [];

    // Validate each edited row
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
          row: index + 2, // +2 for header row and 0-index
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

      toast({
        title: "Import complete",
        description: `${result.success} records imported successfully.`,
      });

      onComplete?.();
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

  const stepProgress = {
    upload: 20,
    map: 40,
    preview: 60,
    validate: 80,
    complete: 100,
  };

  return (
    <Card className="w-full max-w-6xl mx-auto">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <p className="text-sm text-muted-foreground">{description}</p>
        <Progress value={stepProgress[step]} className="mt-4" />
      </CardHeader>

      <CardContent className="space-y-6">
        {step === "upload" && (
          <div className="space-y-6">
            <div
              className="border-2 border-dashed rounded-lg p-12 text-center transition-colors hover:border-primary/50"
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileUpload(file);
              }}
            >
              <UploadIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-sm text-muted-foreground mb-2">
                Drag and drop your file here, or
              </p>
              <input
                type="file"
                accept=".csv,.tsv,.xlsx,.xls"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
                className="hidden"
                id="file-upload"
                aria-label="Upload import file"
              />
              <label htmlFor="file-upload">
                <Button asChild className="cursor-pointer">
                  <span>Choose file</span>
                </Button>
              </label>
              <p className="text-xs text-muted-foreground mt-2">
                Supported formats: CSV, TSV, Excel (.xlsx, .xls)
              </p>
            </div>

            <div className="border rounded-lg p-6 bg-muted/30">
              <div className="flex items-start gap-4">
                <TableChartIcon className="h-8 w-8 text-primary mt-1" />
                <div className="flex-1">
                  <h3 className="font-medium mb-2">Need a template?</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Download our Excel template with pre-filled examples and
                    required columns. Fill it in and upload to import your data.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadTemplate}
                  >
                    <DownloadIcon className="h-4 w-4 mr-2" />
                    Download Template
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === "map" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-sm font-medium">
                Map columns ({rows.length} rows detected)
              </p>
              {file && (
                <p className="text-xs text-muted-foreground">{file.name}</p>
              )}
            </div>

            {requiredFields.map((field) => (
              <div key={field} className="flex items-center gap-4">
                <span className="text-sm font-medium w-32">{field} *</span>
                <ArrowForwardIcon className="h-4 w-4 text-muted-foreground" />
                <select
                  value={mapping[field] || ""}
                  onChange={(e) =>
                    setMapping({ ...mapping, [field]: e.target.value })
                  }
                  className="flex-1 border rounded-md px-3 py-2 text-sm bg-background"
                >
                  <option value="">-- Select column --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {optionalFields.length > 0 && (
              <div className="pt-4 border-t">
                <p className="text-sm font-medium mb-4 text-muted-foreground">
                  Optional fields
                </p>
                {optionalFields.map((field) => (
                  <div key={field} className="flex items-center gap-4 mb-3">
                    <span className="text-sm w-32">{field}</span>
                    <ArrowForwardIcon className="h-4 w-4 text-muted-foreground" />
                    <select
                      value={mapping[field] || ""}
                      onChange={(e) =>
                        setMapping({ ...mapping, [field]: e.target.value })
                      }
                      className="flex-1 border rounded-md px-3 py-2 text-sm bg-background"
                    >
                      <option value="">-- Skip --</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button onClick={handleMappingNext}>Next: Preview Data</Button>
            </div>
          </div>
        )}

        {step === "preview" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium flex items-center gap-2">
                  <EditIcon className="h-4 w-4" />
                  Preview and Edit Data
                </p>
                <p className="text-sm text-muted-foreground">
                  Review and edit {editedRows.length} rows before validation
                </p>
              </div>
            </div>

            <ScrollArea className="h-[400px] border rounded-lg">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    {requiredFields.map((field) => (
                      <TableHead key={field} className="min-w-[150px]">
                        {field.replace(/_/g, " ")} *
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {editedRows.map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-medium text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      {requiredFields.map((field) => {
                        const headerName = mapping[field];
                        return (
                          <TableCell key={field}>
                            <Input
                              value={String(row[headerName] ?? "")}
                              onChange={(e) =>
                                updateRowValue(idx, field, e.target.value)
                              }
                              className="h-8"
                            />
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>

            {editedRows.length > 100 && (
              <p className="text-xs text-muted-foreground text-center">
                Showing all rows. Scroll to see more. All {editedRows.length}{" "}
                rows will be validated.
              </p>
            )}

            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setStep("map")}>
                Back to mapping
              </Button>
              <Button onClick={handleValidate}>Next: Validate</Button>
            </div>
          </div>
        )}

        {step === "validate" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Validation results</p>
                <p className="text-sm text-muted-foreground">
                  {rows.length - validationErrors.length} valid,{" "}
                  {validationErrors.length} errors
                </p>
              </div>
              {validationErrors.length > 0 && (
                <Button variant="outline" size="sm" onClick={downloadErrors}>
                  <DownloadIcon className="h-4 w-4 mr-2" />
                  Download errors
                </Button>
              )}
            </div>

            {validationErrors.length === 0 ? (
              <div className="flex items-center gap-3 p-4 bg-success/10 rounded-lg">
                <CheckCircleIcon className="h-5 w-5 text-success" />
                <span className="text-sm">
                  All rows valid. Ready to import.
                </span>
              </div>
            ) : (
              <div className="border rounded-lg p-4 max-h-64 overflow-y-auto">
                {validationErrors.slice(0, 10).map((error) => (
                  <div
                    key={error.row}
                    className="flex items-start gap-3 py-2 border-b last:border-0"
                  >
                    <ErrorIcon className="h-4 w-4 text-destructive mt-0.5" />
                    <div className="flex-1 text-sm">
                      <span className="font-medium">Row {error.row}:</span>{" "}
                      {error.errors.join(", ")}
                    </div>
                  </div>
                ))}
                {validationErrors.length > 10 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    ... and {validationErrors.length - 10} more errors
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setStep("preview")}>
                Back to preview
              </Button>
              <Button
                onClick={handleImport}
                disabled={rows.length === validationErrors.length}
              >
                Import {rows.length - validationErrors.length} rows
              </Button>
            </div>
          </div>
        )}

        {step === "complete" && importResult && (
          <div className="text-center space-y-4">
            <CheckCircleIcon className="mx-auto h-16 w-16 text-success" />
            <div>
              <p className="font-semibold text-lg">Import complete</p>
              <p className="text-sm text-muted-foreground mt-1">
                {importResult.success} records imported successfully
                {importResult.failed > 0 && `, ${importResult.failed} failed`}
              </p>
            </div>
            <Button
              onClick={() => {
                setStep("upload");
                setFile(null);
                setRows([]);
                setEditedRows([]);
                setHeaders([]);
                setMapping({});
                setValidationErrors([]);
                setImportResult(null);
              }}
            >
              Import another file
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
