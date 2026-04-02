import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import type { ImportResult } from "./hooks/useBulkImport";

export interface BulkImportMappingStepProps {
  isImporting: boolean;
  progress: number;
  result: ImportResult | null;
  showCredentials: boolean;
  onDownloadErrors: () => void;
  onDownloadCredentials: () => void;
}

export function BulkImportMappingStep({
  isImporting,
  progress,
  result,
  showCredentials,
  onDownloadErrors,
  onDownloadCredentials,
}: BulkImportMappingStepProps) {
  return (
    <>
      {/* Progress */}
      {isImporting && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <span>Importing users...</span>
            <span>{progress}%</span>
          </Box>
          <Progress value={progress} />
        </Box>
      )}

      {/* Credentials Download */}
      {showCredentials &&
        result?.credentials &&
        result.credentials.length > 0 && (
          <Alert>
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>Credentials Generated</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {result.credentials.length} user credentials have been
                    generated. Download them securely.
                  </Box>
                </div>
                <Button
                  onClick={onDownloadCredentials}
                  variant="outline"
                  size="sm"
                >
                  <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Download
                </Button>
              </Box>
            </AlertDescription>
          </Alert>
        )}

      {/* Results */}
      {result && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'success.light' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'success.main' }}>
                <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                <Box component="span" sx={{ fontWeight: 500 }}>Success</Box>
              </Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main', mt: 0.5 }}>
                {result.success}
              </Box>
            </Box>
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'error.light' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
                <ErrorIcon sx={{ height: 16, width: 16 }} />
                <Box component="span" sx={{ fontWeight: 500 }}>Failed</Box>
              </Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main', mt: 0.5 }}>
                {result.failed}
              </Box>
            </Box>
          </Box>

          {result.errors.length > 0 && (
            <div>
              <Button
                variant="outline"
                onClick={onDownloadErrors}
                sx={{ width: '100%' }}
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Download Error Report
              </Button>
            </div>
          )}
        </Box>
      )}
    </>
  );
}
