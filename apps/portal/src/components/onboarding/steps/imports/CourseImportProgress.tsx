import Box from "@mui/material/Box";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";

export interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
    value?: string;
  }>;
}

interface CourseImportProgressProps {
  isImporting: boolean;
  progress: number;
  importResult: ImportResult | null;
  parsedDataLength: number;
  hasValidationErrors: boolean;
  onImport: () => void;
}

export function CourseImportProgress({
  isImporting,
  progress,
  importResult,
  parsedDataLength,
  hasValidationErrors,
  onImport,
}: CourseImportProgressProps) {
  return (
    <>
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

      {parsedDataLength > 0 &&
        !hasValidationErrors &&
        !importResult && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={onImport} disabled={isImporting}>
              {isImporting && (
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              )}
              Import {parsedDataLength} Courses
            </Button>
          </Box>
        )}
    </>
  );
}
