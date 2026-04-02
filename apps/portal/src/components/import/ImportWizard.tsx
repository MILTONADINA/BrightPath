/**
 * 4-step import wizard: Upload → Map → Preview/Edit → Validate → Import
 * Supports CSV, TSV, XLSX with auto-detection, data cleaning, and row-level validation
 */

import { useState } from "react";
import Box from "@mui/material/Box";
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
import { useToast } from "@/hooks/useToast";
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
    <Card sx={{ width: '100%', maxWidth: '6xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{description}</Box>
        <Progress value={stepProgress[step]} sx={{ mt: 2 }} />
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {step === "upload" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box
              sx={{ border: 2, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 2, p: 6, textAlign: 'center', transition: 'border-color 150ms', '&:hover': { borderColor: 'primary.main' } }}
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
              <UploadIcon sx={{ mx: 'auto', height: 48, width: 48, color: 'text.secondary', mb: 2 }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                Drag and drop your file here, or
              </Box>
              <Box
                component="input"
                type="file"
                accept=".csv,.tsv,.xlsx,.xls"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
                sx={{ display: 'none' }}
                id="file-upload"
                aria-label="Upload import file"
              />
              <label htmlFor="file-upload">
                <Button asChild sx={{ cursor: 'pointer' }}>
                  <span>Choose file</span>
                </Button>
              </label>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                Supported formats: CSV, TSV, Excel (.xlsx, .xls)
              </Box>
            </Box>

            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 3, bgcolor: 'action.hover' }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                <TableChartIcon sx={{ height: 32, width: 32, color: 'primary.main', mt: 0.5 }} />
                <Box sx={{ flex: 1 }}>
                  <Box component="h3" sx={{ fontWeight: 500, mb: 1 }}>Need a template?</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                    Download our Excel template with pre-filled examples and
                    required columns. Fill it in and upload to import your data.
                  </Box>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadTemplate}
                  >
                    <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Download Template
                  </Button>
                </Box>
              </Box>
            </Box>
          </Box>
        )}

        {step === "map" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                Map columns ({rows.length} rows detected)
              </Box>
              {file && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{file.name}</Box>
              )}
            </Box>

            {requiredFields.map((field) => (
              <Box key={field} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: 128 }}>{field} *</Box>
                <ArrowForwardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <Box
                  component="select"
                  value={mapping[field] || ""}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    setMapping({ ...mapping, [field]: e.target.value })
                  }
                  sx={{ flex: 1, border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 1, fontSize: '0.875rem', bgcolor: 'background.paper' }}
                >
                  <option value="">-- Select column --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </Box>
              </Box>
            ))}

            {optionalFields.length > 0 && (
              <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 2, color: 'text.secondary' }}>
                  Optional fields
                </Box>
                {optionalFields.map((field) => (
                  <Box key={field} sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1.5 }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', width: 128 }}>{field}</Box>
                    <ArrowForwardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box
                      component="select"
                      value={mapping[field] || ""}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        setMapping({ ...mapping, [field]: e.target.value })
                      }
                      sx={{ flex: 1, border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 1, fontSize: '0.875rem', bgcolor: 'background.paper' }}
                    >
                      <option value="">-- Skip --</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </Box>
                  </Box>
                ))}
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
              <Button variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button onClick={handleMappingNext}>Next: Preview Data</Button>
            </Box>
          </Box>
        )}

        {step === "preview" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <EditIcon sx={{ height: 16, width: 16 }} />
                  Preview and Edit Data
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Review and edit {editedRows.length} rows before validation
                </Box>
              </Box>
            </Box>

            <ScrollArea sx={{ height: '400px', border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Table>
                <TableHeader sx={{ position: 'sticky', top: 0, bgcolor: 'background.default', zIndex: 10 }}>
                  <TableRow>
                    <TableHead sx={{ width: 48 }}>#</TableHead>
                    {requiredFields.map((field) => (
                      <TableHead key={field} sx={{ minWidth: '150px' }}>
                        {field.replace(/_/g, " ")} *
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {editedRows.map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell sx={{ fontWeight: 500, color: 'text.secondary' }}>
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
                              sx={{ height: 32 }}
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
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center' }}>
                Showing all rows. Scroll to see more. All {editedRows.length}{" "}
                rows will be validated.
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
              <Button variant="outline" onClick={() => setStep("map")}>
                Back to mapping
              </Button>
              <Button onClick={handleValidate}>Next: Validate</Button>
            </Box>
          </Box>
        )}

        {step === "validate" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontWeight: 500 }}>Validation results</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {rows.length - validationErrors.length} valid,{" "}
                  {validationErrors.length} errors
                </Box>
              </Box>
              {validationErrors.length > 0 && (
                <Button variant="outline" size="sm" onClick={downloadErrors}>
                  <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Download errors
                </Button>
              )}
            </Box>

            {validationErrors.length === 0 ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, bgcolor: 'success.light', borderRadius: 2 }}>
                <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                <Box component="span" sx={{ fontSize: '0.875rem' }}>
                  All rows valid. Ready to import.
                </Box>
              </Box>
            ) : (
              <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, maxHeight: 256, overflowY: 'auto' }}>
                {validationErrors.slice(0, 10).map((error) => (
                  <Box
                    key={error.row}
                    sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, py: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}
                  >
                    <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main', mt: 0.25 }} />
                    <Box sx={{ flex: 1, fontSize: '0.875rem' }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>Row {error.row}:</Box>{" "}
                      {error.errors.join(", ")}
                    </Box>
                  </Box>
                ))}
                {validationErrors.length > 10 && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                    ... and {validationErrors.length - 10} more errors
                  </Box>
                )}
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
              <Button variant="outline" onClick={() => setStep("preview")}>
                Back to preview
              </Button>
              <Button
                onClick={handleImport}
                disabled={rows.length === validationErrors.length}
              >
                Import {rows.length - validationErrors.length} rows
              </Button>
            </Box>
          </Box>
        )}

        {step === "complete" && importResult && (
          <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 2 }}>
            <CheckCircleIcon sx={{ mx: 'auto', height: 64, width: 64, color: 'success.main' }} />
            <Box>
              <Box component="p" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>Import complete</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                {importResult.success} records imported successfully
                {importResult.failed > 0 && `, ${importResult.failed} failed`}
              </Box>
            </Box>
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
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
