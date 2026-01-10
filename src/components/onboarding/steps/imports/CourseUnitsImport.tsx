import { useState, useRef } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUser } from "@/lib/services/authService";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { exportAOAToExcel, readExcelFile } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

interface ParsedCourseUnit {
  row: number;
  course_code: string;
  unit_code: string;
  unit_name: string;
  credits?: number;
  description?: string;
  order_number?: number;
}

interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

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
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    const data = [
      [
        "course_code",
        "unit_code",
        "unit_name",
        "credits",
        "order_number",
        "description",
      ],
      [
        "MATH101",
        "UNIT1",
        "Introduction to Algebra",
        "2",
        "1",
        "Basic algebraic concepts and operations",
      ],
      [
        "MATH101",
        "UNIT2",
        "Linear Equations",
        "2",
        "2",
        "Solving linear equations and systems",
      ],
      [
        "PHYS101",
        "UNIT1",
        "Mechanics Fundamentals",
        "3",
        "1",
        "Newton's laws and motion",
      ],
      [
        "PHYS101",
        "UNIT2",
        "Energy and Work",
        "2",
        "2",
        "Work, energy, and power concepts",
      ],
    ];

    if (format === "xlsx") {
      await exportAOAToExcel(data, "course_units_template", "Course Units");
    } else {
      const csv = data.map((row) => row.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "course_units_template.csv");
    }
  };

  const validateRow = (row: ParsedCourseUnit): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!row.course_code?.trim()) {
      errors.push({
        row: row.row,
        field: "course_code",
        message: "Course code is required",
      });
    }

    if (!row.unit_code?.trim()) {
      errors.push({
        row: row.row,
        field: "unit_code",
        message: "Unit code is required",
      });
    }

    if (!row.unit_name?.trim()) {
      errors.push({
        row: row.row,
        field: "unit_name",
        message: "Unit name is required",
      });
    }

    if (row.credits && (isNaN(row.credits) || row.credits < 0)) {
      errors.push({
        row: row.row,
        field: "credits",
        message: "Credits must be a positive number",
        value: String(row.credits),
      });
    }

    if (row.order_number && (isNaN(row.order_number) || row.order_number < 1)) {
      errors.push({
        row: row.row,
        field: "order_number",
        message: "Order number must be a positive integer",
        value: String(row.order_number),
      });
    }

    return errors;
  };

  const parseCSV = (text: string): ParsedCourseUnit[] => {
    const lines = text.trim().split("\n");
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());

    return lines.slice(1).map((line, index) => {
      const values = line.split(",").map((v) => v.trim());
      const row: ParsedCourseUnit = {
        row: index + 2,
        course_code: "",
        unit_code: "",
        unit_name: "",
        credits: undefined,
        description: undefined,
        order_number: undefined,
      };

      headers.forEach((header, i) => {
        const value = values[i];
        if (header === "credits" || header === "order_number") {
          const numValue = value ? parseInt(value) : undefined;
          if (header === "credits") row.credits = numValue;
          if (header === "order_number") row.order_number = numValue;
        } else if (header in row) {
          (row as Record<string, string | number | undefined>)[header] =
            value || "";
        }
      });

      return row;
    });
  };

  const parseExcel = async (file: File): Promise<ParsedCourseUnit[]> => {
    const result = await readExcelFile(file);
    const jsonData = result.data;

    if (jsonData.length === 0) {
      throw new Error(
        "Excel file must contain headers and at least one data row"
      );
    }

    const parsed = jsonData.map((rowData, index) => {
      const row: ParsedCourseUnit = {
        row: index + 2,
        course_code: "",
        unit_code: "",
        unit_name: "",
        credits: undefined,
        description: undefined,
        order_number: undefined,
      };

      // Map the Excel row data to our ParsedCourseUnit structure
      if (rowData.course_code !== undefined)
        row.course_code = String(rowData.course_code).trim();
      if (rowData.unit_code !== undefined)
        row.unit_code = String(rowData.unit_code).trim();
      if (rowData.unit_name !== undefined)
        row.unit_name = String(rowData.unit_name).trim();
      if (rowData.description !== undefined)
        row.description = String(rowData.description).trim();
      if (rowData.credits !== undefined) {
        const credits = parseInt(String(rowData.credits));
        row.credits = isNaN(credits) ? undefined : credits;
      }
      if (rowData.order_number !== undefined) {
        const orderNum = parseInt(String(rowData.order_number));
        row.order_number = isNaN(orderNum) ? undefined : orderNum;
      }

      return row;
    });

    return parsed;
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
      await Analytics.trackImportValidationStarted(
        "course_units",
        correlationId
      );

      let parsed: ParsedCourseUnit[];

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
          "course_units",
          parsed.length,
          correlationId
        );
        toast({
          title: "Validation Successful",
          description: `${parsed.length} course units ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed(
          "course_units",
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
      const user = await getCurrentUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error("No tenant found");

      const result: ImportResult = {
        total: parsedData.length,
        successful: 0,
        failed: 0,
        errors: [],
      };

      for (let i = 0; i < parsedData.length; i++) {
        const unit = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          // Find course by code
          const { data: course } = await supabase
            .from("courses")
            .select("id")
            .eq("code", unit.course_code)
            .maybeSingle();

          if (!course) {
            result.errors.push({
              row: unit.row,
              field: "course_code",
              message: "Course not found",
              value: unit.course_code,
            });
            result.failed++;
            continue;
          }

          // Check for duplicate unit code in this course
          const { data: existing } = await supabase
            .from("course_units")
            .select("id")
            .eq("course_id", course.id)
            .eq("unit_code", unit.unit_code)
            .maybeSingle();

          if (existing) {
            result.errors.push({
              row: unit.row,
              field: "unit_code",
              message: "Duplicate unit code for this course",
              value: unit.unit_code,
            });
            result.failed++;
            continue;
          }

          // Insert course unit
          const { error: insertError } = await supabase
            .from("course_units")
            .insert({
              tenant_id: profile.tenant_id,
              course_id: course.id,
              unit_code: unit.unit_code,
              unit_name: unit.unit_name,
              credits: unit.credits,
              description: unit.description,
              order_number: unit.order_number || 1,
            });

          if (insertError) {
            console.error('[IMPORT DEBUG] Course unit insert error:', {
              message: insertError.message,
              details: insertError.details,
              hint: insertError.hint,
              code: insertError.code,
              unitData: unit
            });
            throw insertError;
          }

          result.successful++;
        } catch (error: unknown) {
          result.errors.push({
            row: unit.row,
            field: "general",
            message:
              (error instanceof Error ? error.message : String(error)) ||
              "Failed to import unit",
          });
          result.failed++;
        }
      }

      setImportResult(result);
      await Analytics.trackImportCommitted(
        "course_units",
        result.successful,
        result.failed,
        correlationId
      );

      if (result.successful > 0) {
        toast({
          title: "Import Complete",
          description: `Successfully imported ${result.successful} of ${result.total} course units`,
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Course Units</CardTitle>
        <CardDescription>
          Upload CSV or Excel file with course units/modules (sub-components of
          courses for universities)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => downloadTemplate("csv")}>
            <DownloadIcon className="h-4 w-4 mr-2" />
            Download CSV Template
          </Button>
          <Button variant="outline" onClick={() => downloadTemplate("xlsx")}>
            <TableChartIcon className="h-4 w-4 mr-2" />
            Download Excel Template
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isValidating || isImporting}
          >
            <UploadIcon className="h-4 w-4 mr-2" />
            Upload File
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={handleFileUpload}
            aria-label="Upload course units file"
          />
        </div>

        {isValidating && (
          <Alert>
            <CircularProgress className="h-4 w-4 animate-spin" />
            <AlertDescription>Validating file...</AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && !importResult && (
          <Alert>
            <DescriptionIcon className="h-4 w-4" />
            <AlertDescription>
              Parsed {parsedData.length} rows from file
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Alert variant="destructive">
            <ErrorIcon className="h-4 w-4" />
            <AlertDescription>
              Found {validationErrors.length} validation errors. Please fix them
              before importing.
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Validation Errors</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Field</TableHead>
                      <TableHead>Error</TableHead>
                      <TableHead>Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validationErrors.map((error) => (
                      <TableRow key={`${error.row}-${error.field}`}>
                        <TableCell>{error.row}</TableCell>
                        <TableCell className="font-mono text-sm">
                          {error.field}
                        </TableCell>
                        <TableCell>{error.message}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {error.value || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {parsedData.length > 0 &&
          validationErrors.length === 0 &&
          !importResult && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Preview ({parsedData.length} course units)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Course Code</TableHead>
                        <TableHead>Unit Code</TableHead>
                        <TableHead>Unit Name</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Order</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedData.slice(0, 10).map((unit) => (
                        <TableRow key={unit.row}>
                          <TableCell>{unit.course_code}</TableCell>
                          <TableCell>{unit.unit_code}</TableCell>
                          <TableCell>{unit.unit_name}</TableCell>
                          <TableCell>{unit.credits || "-"}</TableCell>
                          <TableCell>{unit.order_number || 1}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {parsedData.length > 10 && (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      Showing first 10 of {parsedData.length} course units
                    </p>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          )}

        {isImporting && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-center text-muted-foreground">
              Importing... {Math.round(progress)}%
            </p>
          </div>
        )}

        {importResult && (
          <Alert
            variant={importResult.failed === 0 ? "success" : "destructive"}
          >
            {importResult.failed === 0 ? (
              <CheckCircleIcon className="h-4 w-4" />
            ) : (
              <CancelIcon className="h-4 w-4" />
            )}
            <AlertDescription>
              Import complete: {importResult.successful} successful,{" "}
              {importResult.failed} failed
              {importResult.errors.length > 0 && (
                <div className="mt-2 text-xs space-y-1">
                  {importResult.errors.slice(0, 3).map((error) => (
                    <div key={`${error.row}-${error.field || 'err'}`}>
                      Row {error.row}: {error.message}
                    </div>
                  ))}
                  {importResult.errors.length > 3 && (
                    <div>
                      ...and {importResult.errors.length - 3} more errors
                    </div>
                  )}
                </div>
              )}
            </AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 &&
          validationErrors.length === 0 &&
          !importResult && (
            <div className="flex justify-end">
              <Button onClick={handleImport} disabled={isImporting}>
                {isImporting && (
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                )}
                Import {parsedData.length} Course Units
              </Button>
            </div>
          )}
      </CardContent>
    </Card>
  );
}
