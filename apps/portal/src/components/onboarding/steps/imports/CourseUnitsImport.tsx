import { useState, useRef } from "react";
import { createCsvBlob } from '@/lib/exports/portal-export';
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { importCourseUnits } from "@/lib/api/settings";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { exportAOAToExcel, readExcelFile } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";
import { buildCsv } from '@/lib/csv/serializeCsv';
import { Box } from "@mui/material";

import type { ParsedCourseUnit, ImportResult } from "./courseUnitsTypes";
import {
  mapCourseUnitImportErrors,
  validateRow,
  parseCSV,
  parseExcel,
} from "./courseUnitsTypes";
import { ValidationErrorsTable, PreviewTable } from "./CourseUnitsPreviewTable";

export function CourseUnitsImport({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedCourseUnit[]>([]);
  const [validationErrors, setValidationErrors] = useState<
    { row: number; field: string; message: string; value?: string }[]
  >([]);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    try {
      const data = [
        ["course_code", "unit_code", "unit_name", "credits", "order_number", "description"],
        ["MATH101", "UNIT1", "Introduction to Algebra", "2", "1", "Basic algebraic concepts and operations"],
        ["MATH101", "UNIT2", "Linear Equations", "2", "2", "Solving linear equations and systems"],
        ["PHYS101", "UNIT1", "Mechanics Fundamentals", "3", "1", "Newton's laws and motion"],
        ["PHYS101", "UNIT2", "Energy and Work", "2", "2", "Work, energy, and power concepts"],
      ];

      if (format === "xlsx") {
        await exportAOAToExcel(data, "course_units_template", "Course Units");
      } else {
        const csv = buildCsv(data, { lineEnding: '\n' });
        const blob = createCsvBlob(csv);
        downloadBlob(blob, "course_units_template.csv");
      }
    } catch (error: unknown) {
      toast({ title: "Download failed", description: error instanceof Error ? error.message : "Failed to download template", variant: "destructive" });
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setParsedData([]);
    setValidationErrors([]);
    setImportResult(null);

    try {
      await Analytics.trackImportValidationStarted("course_units", correlationId);

      let parsed: ParsedCourseUnit[];

      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
        parsed = await parseExcel(file, readExcelFile);
      } else if (file.name.endsWith(".csv")) {
        const text = await file.text();
        parsed = parseCSV(text);
      } else {
        throw new Error("Unsupported file format. Please upload CSV or Excel files.");
      }

      setParsedData(parsed);

      const allErrors = parsed.flatMap((row) => validateRow(row));
      setValidationErrors(allErrors);

      if (allErrors.length === 0) {
        await Analytics.trackImportValidationSucceeded("course_units", parsed.length, correlationId);
        toast({ title: "Validation Successful", description: `${parsed.length} course units ready to import` });
      } else {
        await Analytics.trackImportValidationFailed("course_units", allErrors.length, correlationId);
        toast({ title: "Validation Errors Found", description: `Found ${allErrors.length} errors in ${parsed.length} rows`, variant: "destructive" });
      }
    } catch (error: unknown) {
      toast({ title: "Error", description: (error instanceof Error ? error.message : String(error)) || "Failed to parse file", variant: "destructive" });
    } finally {
      setIsValidating(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleImport = async () => {
    if (validationErrors.length > 0) {
      toast({ title: "Cannot Import", description: "Please fix validation errors first", variant: "destructive" });
      return;
    }

    setIsImporting(true);
    setProgress(0);

    try {
      setProgress(50);
      const apiResult = await importCourseUnits(
        parsedData.map((unit) => ({
          course_code: unit.course_code,
          unit_code: unit.unit_code,
          unit_name: unit.unit_name,
          credits: unit.credits,
          description: unit.description,
          order_number: unit.order_number,
        }))
      );

      setProgress(100);

      const result: ImportResult = {
        total: parsedData.length,
        successful: apiResult.successful,
        failed: apiResult.failed,
        errors: mapCourseUnitImportErrors(apiResult.errors, parsedData),
      };

      setImportResult(result);
      await Analytics.trackImportCommitted("course_units", result.successful, result.failed, correlationId);

      if (result.successful > 0) {
        toast({ title: "Import Complete", description: `Successfully imported ${result.successful} of ${result.total} course units` });
        onComplete();
      }
    } catch (error: unknown) {
      toast({ title: "Import Failed", description: error instanceof Error ? error.message : String(error), variant: "destructive" });
    } finally {
      setIsImporting(false);
      setProgress(0);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Course Units</CardTitle>
        <CardDescription>
          Upload CSV or Excel file with course units/modules (sub-components of courses for universities)
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={() => { void downloadTemplate("csv"); }}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download CSV Template
          </Button>
          <Button variant="outline" onClick={() => { void downloadTemplate("xlsx"); }}>
            <TableChartIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Excel Template
          </Button>
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isValidating || isImporting}>
            <UploadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Upload File
          </Button>
          <Box component="input" ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" sx={{ display: 'none' }} onChange={(e) => { void handleFileUpload(e); }} aria-label="Upload course units file" />
        </Box>

        {isValidating && (
          <Alert>
            <CircularProgress size={16} />
            <AlertDescription>Validating file...</AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && !importResult && (
          <Alert>
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>Parsed {parsedData.length} rows from file</AlertDescription>
          </Alert>
        )}

        <ValidationErrorsTable validationErrors={validationErrors} />

        {parsedData.length > 0 && validationErrors.length === 0 && !importResult && (
          <PreviewTable parsedData={parsedData} />
        )}

        {isImporting && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Progress value={progress} />
            <Box component="p" sx={{ fontSize: '0.875rem', textAlign: 'center', color: 'text.secondary' }}>
              Importing... {Math.round(progress)}%
            </Box>
          </Box>
        )}

        {importResult && (
          <Alert variant={importResult.failed === 0 ? "success" : "destructive"}>
            {importResult.failed === 0 ? (
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            ) : (
              <CancelIcon sx={{ height: 16, width: 16 }} />
            )}
            <AlertDescription>
              Import complete: {importResult.successful} successful, {importResult.failed} failed
              {importResult.errors.length > 0 && (
                <Box sx={{ mt: 1, fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {importResult.errors.slice(0, 3).map((error) => (
                    <div key={`${error.row}-${error.field || 'err'}`}>
                      Row {error.row}: {error.message}
                    </div>
                  ))}
                  {importResult.errors.length > 3 && (
                    <div>...and {importResult.errors.length - 3} more errors</div>
                  )}
                </Box>
              )}
            </AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && validationErrors.length === 0 && !importResult && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={() => { void handleImport(); }} disabled={isImporting}>
              {isImporting && (
                <CircularProgress size={16} sx={{ mr: 1 }} />
              )}
              Import {parsedData.length} Course Units
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
