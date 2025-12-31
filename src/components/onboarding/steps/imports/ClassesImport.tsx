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
import { useToast } from "@/hooks/use-toast";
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
import ExcelJS from "exceljs";
import { exportAOAToExcel, readExcelFile } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

interface ClassesImportProps {
  onComplete: () => void;
  correlationId: string;
}

interface ParsedClass {
  row: number;
  name: string;
  program: string;
  capacity?: number;
  academic_year?: string;
  class_teacher_email?: string; // NEW: Assign class teacher via email
}

interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function ClassesImport({
  onComplete,
  correlationId,
}: ClassesImportProps) {
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedClass[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    const data = [
      ["name", "program", "capacity", "academic_year", "class_teacher_email"],
      ["Form 1A", "Form 1", 40, "2024", "alice.j@example.com"],
      ["Form 2B", "Form 2", 38, "2024", "bob.w@example.com"],
      ["Form 3C", "Form 3", 35, "2024", ""],
    ];

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Classes");
      
      ws.addRow(data[0]);
      data.slice(1).forEach(row => ws.addRow(row));
      
      // Add dropdown for program (column B, index 2) from database
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("tenant_id")
            .eq("id", user.id)
            .single();
          
          if (profile?.tenant_id) {
            const { data: programs } = await supabase
              .from("programs")
              .select("name")
              .eq("tenant_id", profile.tenant_id);
            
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
          }
        }
      } catch (error) {
        console.warn("Could not add program dropdown:", error);
      }
      
      await exportAOAToExcel(data, "classes_template", "Classes");
    } else {
      const csv = data.map((row) => row.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "classes_template.csv");
    }
  };

  const validateRow = (row: ParsedClass): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!row.name?.trim()) {
      errors.push({
        row: row.row,
        field: "name",
        message: "Class name is required",
      });
    }

    if (!row.program?.trim()) {
      errors.push({
        row: row.row,
        field: "program",
        message: "Program is required",
      });
    }

    if (row.capacity && isNaN(Number(row.capacity))) {
      errors.push({
        row: row.row,
        field: "capacity",
        message: "Capacity must be a number",
        value: String(row.capacity),
      });
    }

    return errors;
  };

  const parseCSV = (text: string): ParsedClass[] => {
    const lines = text.split("\n").filter((line) => line.trim());
    // Detect delimiter: check if first line has tabs or commas
    const delimiter = lines[0].includes("\t") ? "\t" : ",";
    const headers = lines[0]
      .split(delimiter)
      .map((h) => h.trim().toLowerCase());

    return lines.slice(1).map((line, index) => {
      const values = line.split(delimiter);
      const row: ParsedClass = {
        row: index + 2,
        name: "",
        program: "",
        capacity: undefined,
        academic_year: undefined,
      };

      headers.forEach((header, i) => {
        const value = values[i]?.trim() || "";
        if (header === "capacity" && value) {
          row.capacity = parseInt(value) || undefined;
        } else if (header in row) {
          (row as Record<string, string | number | undefined>)[header] = value;
        }
      });

      return row;
    });
  };

  const parseExcel = async (file: File): Promise<ParsedClass[]> => {
    const result = await readExcelFile(file);
    const jsonData = result.data;

    if (jsonData.length === 0) {
      throw new Error(
        "Excel file must contain headers and at least one data row"
      );
    }

    const parsed = jsonData.map((rowData, index) => {
      const row: ParsedClass = {
        row: index + 2,
        name: "",
        program: "",
        capacity: undefined,
        academic_year: undefined,
        class_teacher_email: "",
      };

      // Map the Excel row data to our ParsedClass structure
      if (rowData.name !== undefined) row.name = String(rowData.name).trim();
      if (rowData.program !== undefined)
        row.program = String(rowData.program).trim();
      if (rowData.capacity !== undefined) {
        const cap = parseInt(String(rowData.capacity));
        row.capacity = isNaN(cap) ? undefined : cap;
      }
      if (rowData.academic_year !== undefined)
        row.academic_year = String(rowData.academic_year).trim();
      if (rowData.class_teacher_email !== undefined)
        row.class_teacher_email = String(rowData.class_teacher_email).trim();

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
      const {
        data: { user },
      } = await supabase.auth.getUser();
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
        const classData = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          // Get program ID
          let programQuery = supabase
            .from("programs")
            .select("id")
            .eq("name", classData.program);
          
          // Handle null vs non-null school_id
          if (profile.school_id) {
            programQuery = programQuery.eq("school_id", profile.school_id);
          } else {
            programQuery = programQuery.is("school_id", null);
          }
          
          const programResult = await programQuery.maybeSingle();

          if (!programResult.data) {
            result.errors.push({
              row: classData.row,
              field: "program",
              message: "Program not found",
              value: classData.program,
            });
            result.failed++;
            continue;
          }

          const programId = programResult.data.id;

          // Check for duplicate class name
          const existingQuery = await supabase
            .from("class_sections")
            .select("id")
            .eq("name", classData.name)
            .eq("program_id", programId)
            .maybeSingle();

          if (existingQuery.data) {
            result.errors.push({
              row: classData.row,
              field: "name",
              message: "Duplicate class name",
              value: classData.name,
            });
            result.failed++;
            continue;
          }

          // Get academic year ID if provided
          let academicYearId: string | null = null;
          if (classData.academic_year) {
            const yearQuery = await supabase
              .from("academic_years")
              .select("id")
              .eq("name", classData.academic_year)
              .eq("tenant_id", profile.tenant_id)
              .maybeSingle();

            academicYearId = yearQuery.data?.id || null;
          }

          // Get class teacher ID if provided
          let classTeacherId: string | null = null;
          if (classData.class_teacher_email && classData.class_teacher_email.trim()) {
            const teacherQuery = await supabase
              .from("profiles")
              .select("id")
              .eq("email", classData.class_teacher_email.trim())
              .eq("tenant_id", profile.tenant_id)
              .maybeSingle();

            classTeacherId = teacherQuery.data?.id || null;
          }

          // Insert class
          const { error: insertError } = await supabase
            .from("class_sections")
            .insert({
              name: classData.name,
              program_id: programId,
              capacity: classData.capacity ? Number(classData.capacity) : null,
              academic_year_id: academicYearId,
              class_teacher_id: classTeacherId,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
            });

          if (insertError) {
            console.error('[IMPORT DEBUG] Class insert error:', {
              message: insertError.message,
              details: insertError.details,
              hint: insertError.hint,
              code: insertError.code,
              classData: {
                name: classData.name,
                program_id: programId,
                capacity: classData.capacity,
                academic_year_id: academicYearId,
                class_teacher_id: classTeacherId,
                tenant_id: profile.tenant_id,
                school_id: profile.school_id,
              }
            });
            throw insertError;
          }

          result.successful++;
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Class Sections</CardTitle>
        <CardDescription>
          Upload CSV or Excel file with class sections/student groups (e.g.,
          "Form 1A", "Grade 10B")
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
            aria-label="Upload classes file"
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
                    {validationErrors.map((error, index) => (
                      <TableRow key={index}>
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
                  Preview ({parsedData.length} classes)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Program</TableHead>
                        <TableHead>Capacity</TableHead>
                        <TableHead>Academic Year</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedData.slice(0, 10).map((classData) => (
                        <TableRow key={classData.row}>
                          <TableCell>{classData.name}</TableCell>
                          <TableCell>{classData.program}</TableCell>
                          <TableCell>{classData.capacity || "-"}</TableCell>
                          <TableCell>
                            {classData.academic_year || "-"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {parsedData.length > 10 && (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      Showing first 10 of {parsedData.length} classes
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
                  {importResult.errors.slice(0, 3).map((error, idx) => (
                    <div key={idx}>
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
                Import {parsedData.length} Classes
              </Button>
            </div>
          )}
      </CardContent>
    </Card>
  );
}
