import { useState, useRef } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import {
  getCourseImportContext,
  getProgramsForImport,
  getDepartmentsForCourseImport,
  checkDuplicateCourseCode,
  getProgramByName,
  getDepartmentByName,
} from "@/lib/api/course-import";
import { backendApi } from "@/lib/backend-api";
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
import ExcelJS from "exceljs";
import { exportAOAToExcel, readExcelFile } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

interface ParsedCourse {
  row: number;
  code: string;
  name: string;
  program: string;
  department?: string;
  credits?: number;
  description?: string;
}

interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function CourseImport({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedCourse[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    const data = [
      ["code", "name", "program", "department", "credits", "description"],
      [
        "MATH101",
        "Introduction to Algebra",
        "Form 1",
        "Mathematics",
        "4",
        "Basic algebraic concepts",
      ],
      [
        "PHYS101",
        "Physics Fundamentals",
        "Form 1",
        "Science",
        "4",
        "Introduction to physics principles",
      ],
      [
        "ENG101",
        "English Language",
        "Form 1",
        "Languages",
        "4",
        "Grammar and composition fundamentals",
      ],
    ];

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Courses");
      
      ws.addRow(data[0]);
      data.slice(1).forEach(row => ws.addRow(row));
      
      // Add dropdowns for program and department from database
      try {
        const { profile } = await getCourseImportContext();

        // Program dropdown (column C, index 3)
        const programs = await getProgramsForImport(profile.tenant_id);
        if (programs && programs.length > 0) {
          const programNames = programs.map(p => p.name).join(",");
          if (programNames.length < 250) {
            for (let i = 2; i <= 100; i++) {
              ws.getCell(`C${i}`).dataValidation = {
                type: "list",
                allowBlank: true,
                formulae: [`"${programNames}"`],
                showErrorMessage: true,
                errorTitle: "Invalid Program",
                error: "Select from available programs"
              };
            }
          }
        }

        // Department dropdown (column D, index 4)
        const departments = await getDepartmentsForCourseImport(profile.tenant_id);
        if (departments && departments.length > 0) {
          const deptNames = departments.map(d => d.name).join(",");
          if (deptNames.length < 250) {
            for (let i = 2; i <= 100; i++) {
              ws.getCell(`D${i}`).dataValidation = {
                type: "list",
                allowBlank: true,
                formulae: [`"${deptNames}"`],
                showErrorMessage: true,
                errorTitle: "Invalid Department",
                error: "Select from available departments"
              };
            }
          }
        }
      } catch (error) {
        prodConsole.warn("Could not add dropdown:", error);
      }
      
      await exportAOAToExcel(data, "courses_template", "Courses");
    } else {
      const csv = data.map((row) => row.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "courses_template.csv");
    }
  };


  const downloadPrograms = async () => {
    try {
      const { profile } = await getCourseImportContext();
      const programs = await getProgramsForImport(profile.tenant_id);

      if (!programs || programs.length === 0) {
        toast({
          title: "No programs found",
          description: "Please create programs first",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["program_name"],
        ...programs.map((p) => [p.name]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "available_programs.csv");

      toast({
        title: "Reference Data Downloaded",
        description: `Downloaded ${programs.length} programs`,
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to download reference data",
        variant: "destructive",
      });
    }
  };

  const downloadDepartments = async () => {
    try {
      const { profile } = await getCourseImportContext();
      const departments = await getDepartmentsForCourseImport(profile.tenant_id);

      if (!departments || departments.length === 0) {
        toast({
          title: "No departments found",
          description: "Please create departments first",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["department_name"],
        ...departments.map((d) => [d.name]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "available_departments.csv");

      toast({
        title: "Reference Data Downloaded",
        description: `Downloaded ${departments.length} departments`,
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to download reference data",
        variant: "destructive",
      });
    }
  };


  const validateRow = (row: ParsedCourse): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!row.code?.trim()) {
      errors.push({
        row: row.row,
        field: "code",
        message: "Course code is required",
      });
    }

    if (!row.name?.trim()) {
      errors.push({
        row: row.row,
        field: "name",
        message: "Course name is required",
      });
    }

    if (!row.program?.trim()) {
      errors.push({
        row: row.row,
        field: "program",
        message: "Program is required",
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

    return errors;
  };

  const parseCSV = (text: string): ParsedCourse[] => {
    const lines = text.split("\n").filter((line) => line.trim());
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());

    return lines.slice(1).map((line, index) => {
      const values = line.split(",");
      const row: ParsedCourse = {
        row: index + 2,
        code: "",
        name: "",
        program: "",
        department: undefined,
        credits: undefined,
        description: undefined,
      };

      headers.forEach((header, i) => {
        const value = values[i]?.trim() || "";
        if (header === "credits" && value) {
          row.credits = parseFloat(value);
        } else if (header in row) {
          (row as Record<string, string | number | undefined>)[header] = value;
        }
      });

      return row;
    });
  };

  const parseExcel = async (file: File): Promise<ParsedCourse[]> => {
    const result = await readExcelFile(file);
    const jsonData = result.data;

    if (jsonData.length === 0) {
      throw new Error(
        "Excel file must contain headers and at least one data row"
      );
    }

    const parsed = jsonData.map(
      (rowData: Record<string, unknown>, index: number) => {
        const row: ParsedCourse = {
          row: index + 2,
          code: "",
          name: "",
          program: "",
          department: undefined,
          credits: undefined,
          description: undefined,
        };

        // Map the Excel row data to our ParsedCourse structure
        if (rowData.code !== undefined) 
          row.code = String(rowData.code).trim();
        if (rowData.name !== undefined) 
          row.name = String(rowData.name).trim();
        if (rowData.program !== undefined) 
          row.program = String(rowData.program).trim();
        if (rowData.department !== undefined) 
          row.department = String(rowData.department).trim();
        if (rowData.credits !== undefined) {
          const credits = parseFloat(String(rowData.credits));
          row.credits = isNaN(credits) ? undefined : credits;
        }
        if (rowData.description !== undefined) 
          row.description = String(rowData.description).trim();

        return row;
      }
    );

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
      await Analytics.trackImportValidationStarted("courses", correlationId);

      let parsed: ParsedCourse[];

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
          "courses",
          parsed.length,
          correlationId
        );
        toast({
          title: "Validation Successful",
          description: `${parsed.length} courses ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed(
          "courses",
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
      const { profile } = await getCourseImportContext();

      const result: ImportResult = {
        total: parsedData.length,
        successful: 0,
        failed: 0,
        errors: [],
      };

      for (let i = 0; i < parsedData.length; i++) {
        const course = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          // Check for duplicate course code
          const existing = await checkDuplicateCourseCode(course.code);

          if (existing) {
            result.errors.push({
              row: course.row,
              field: "code",
              message: "Duplicate course code",
              value: course.code,
            });
            result.failed++;
            continue;
          }

          // Get program ID by name
          const programData = await getProgramByName(course.program, profile.tenant_id);

          if (!programData) {
            result.errors.push({
              row: course.row,
              field: "program",
              message: "Program not found",
              value: course.program,
            });
            result.failed++;
            continue;
          }

          // Get department ID by name if provided
          let departmentId: string | null = null;
          if (course.department) {
            const deptData = await getDepartmentByName(course.department);
            departmentId = deptData?.id || null;
          }

          // Create course via API
          const { data: courseData } = await backendApi.post('/courses', {
            code: course.code,
            name: course.name,
            program_id: programData.id,
            department_id: departmentId,
            credits: course.credits || null,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          });

          if (!courseData) {
            prodConsole.error('[IMPORT DEBUG] Course insert failed:', {
              courseData: {
                code: course.code,
                name: course.name,
                program_id: programQuery.data.id,
                department_id: departmentId,
                credits: course.credits,
                tenant_id: profile.tenant_id,
                school_id: profile.school_id
              }
            });
            throw new Error('Failed to create course');
          }

          result.successful++;
        } catch (error: unknown) {
          result.errors.push({
            row: course.row,
            field: "import",
            message: error instanceof Error ? error.message : String(error),
          });
          result.failed++;
        }
      }

      setImportResult(result);

      await Analytics.trackImportCommitted(
        "courses",
        result.successful,
        result.failed,
        correlationId
      );

      if (result.successful > 0) {
        toast({
          title: "Import Complete",
          description: `Successfully imported ${result.successful} courses`,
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
        <CardTitle>Import Academic Courses</CardTitle>
        <CardDescription>
          Upload CSV or Excel file with academic subjects/courses (e.g.,
          "MATH101 - Introduction to Algebra")
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={() => downloadTemplate("csv")}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download CSV Template
          </Button>
          <Button variant="outline" onClick={() => downloadTemplate("xlsx")}>
            <TableChartIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Excel Template
          </Button>
          <Button variant="outline" onClick={downloadPrograms}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Programs
          </Button>
          <Button variant="outline" onClick={downloadDepartments}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Departments
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isValidating || isImporting}
          >
            <UploadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Upload File
          </Button>
          <Box component="input"
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            sx={{ display: 'none' }}
            onChange={handleFileUpload}
            aria-label="Upload courses file"
          />
        </Box>

        {isValidating && (
          <Alert>
            <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
            <AlertDescription>Validating file...</AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && !importResult && (
          <Alert>
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Parsed {parsedData.length} rows from file
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Found {validationErrors.length} validation errors. Please fix them
              before importing.
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle sx={{ fontSize: '1rem' }}>Validation Errors</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea sx={{ height: '300px' }}>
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
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                          {error.field}
                        </TableCell>
                        <TableCell>{error.message}</TableCell>
                        <TableCell sx={{ color: 'text.secondary' }}>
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
                <CardTitle sx={{ fontSize: '1rem' }}>
                  Preview ({parsedData.length} courses)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea sx={{ height: '300px' }}>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Program</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Credits</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedData.slice(0, 10).map((course) => (
                        <TableRow key={course.row}>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                            {course.code}
                          </TableCell>
                          <TableCell>{course.name}</TableCell>
                          <TableCell>{course.program}</TableCell>
                          <TableCell>{course.department || "-"}</TableCell>
                          <TableCell>{course.credits || "-"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {parsedData.length > 10 && (
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 1 }}>
                      Showing first 10 of {parsedData.length} courses
                    </Box>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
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
          <Alert
            variant={importResult.failed === 0 ? "success" : "destructive"}
          >
            {importResult.failed === 0 ? (
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            ) : (
              <CancelIcon sx={{ height: 16, width: 16 }} />
            )}
            <AlertDescription>
              Import complete: {importResult.successful} successful,{" "}
              {importResult.failed} failed
              {importResult.errors.length > 0 && (
                <Box sx={{ mt: 1, fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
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
                </Box>
              )}
            </AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 &&
          validationErrors.length === 0 &&
          !importResult && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button onClick={handleImport} disabled={isImporting}>
                {isImporting && (
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                )}
                Import {parsedData.length} Courses
              </Button>
            </Box>
          )}
      </CardContent>
    </Card>
  );
}
