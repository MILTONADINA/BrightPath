import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import {
  getCourseImportContext,
  checkDuplicateCourseCode,
  getProgramByName,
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
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { useCourseParser } from "./hooks/useCourseParser";
import { useCourseTemplates } from "./hooks/useCourseTemplates";
import { CoursePreviewTable } from "./CoursePreviewTable";
import { CourseValidationErrors } from "./CourseValidationErrors";
import { CourseImportProgress, type ImportResult } from "./CourseImportProgress";

export function CourseImport({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const { toast } = useToast();

  const {
    isValidating,
    parsedData,
    validationErrors,
    fileInputRef,
    handleFileUpload,
  } = useCourseParser(correlationId);

  const { downloadTemplate, downloadPrograms, downloadDepartments } =
    useCourseTemplates();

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

          // Map the parsed row to the backend CreateCourseDto contract.
          // tenant_id/school_id are derived server-side from the JWT — never
          // sent from the client. department_id is not whitelisted by the DTO,
          // so it is omitted (the global ValidationPipe forbidNonWhitelisted
          // would otherwise 400 the request).
          const coursePayload = {
            course_code: course.code,
            course_name: course.name,
            // credit_hours is @IsInt @Min(0) — coerce to a non-negative integer.
            credit_hours: Math.max(0, Math.trunc(Number(course.credits) || 0)),
            // level is required @IsInt @Min(1); default to 1 (not captured in
            // the current import sheet).
            level: 1,
            program_id: programData.id,
          };

          const { data: courseData } = await backendApi.post(
            '/academic/courses',
            coursePayload,
          );

          if (!courseData) {
            prodConsole.error('[IMPORT DEBUG] Course insert failed:', {
              courseData: coursePayload,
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
            <CircularProgress size={16} />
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

        <CourseValidationErrors validationErrors={validationErrors} />

        {parsedData.length > 0 &&
          validationErrors.length === 0 &&
          !importResult && (
            <CoursePreviewTable parsedData={parsedData} />
          )}

        <CourseImportProgress
          isImporting={isImporting}
          progress={progress}
          importResult={importResult}
          parsedDataLength={parsedData.length}
          hasValidationErrors={validationErrors.length > 0}
          onImport={handleImport}
        />
      </CardContent>
    </Card>
  );
}
