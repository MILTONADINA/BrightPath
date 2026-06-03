import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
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
import { Box } from "@mui/material";
import { useStudentImport } from "./hooks/useStudentImport";
import { StudentImportUpload } from "./StudentImportUpload";
import { StudentImportPreview } from "./StudentImportPreview";
import { StudentImportValidation } from "./StudentImportValidation";

export interface StudentImportProps {
  onComplete: () => void;
  correlationId: string;
}

export function StudentImport({ onComplete, correlationId }: StudentImportProps) {
  const {
    isValidating,
    isImporting,
    parsedData,
    validationErrors,
    importResult,
    progress,
    fileInputRef,
    downloadTemplate,
    downloadReferenceData,
    handleFileUpload,
    handleImport,
  } = useStudentImport(correlationId, onComplete);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Students</CardTitle>
        <CardDescription>
          Upload a CSV or Excel file with student information
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <StudentImportUpload
          isValidating={isValidating}
          isImporting={isImporting}
          fileInputRef={fileInputRef}
          downloadTemplate={downloadTemplate}
          downloadReferenceData={downloadReferenceData}
          handleFileUpload={handleFileUpload}
        />

        <StudentImportPreview
          parsedData={parsedData}
          hasImportResult={!!importResult}
          hasValidationErrors={validationErrors.length > 0}
        />

        <StudentImportValidation validationErrors={validationErrors} />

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
                  {importResult.errors.slice(0, 3).map((error, idx) => (
                    <div key={`student-error-${error.row}-${idx}`}>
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
                Import {parsedData.length} Students
              </Button>
            </Box>
          )}
      </CardContent>
    </Card>
  );
}
