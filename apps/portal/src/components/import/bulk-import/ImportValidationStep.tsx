import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";
import type { ValidationResult } from "./importTypes";

interface ImportValidationStepProps {
  validationResult: ValidationResult;
  isProcessing: boolean;
  onBack: () => void;
  onCommit: () => void;
  onDownloadErrors: () => void;
}

export function ImportValidationStep({
  validationResult,
  isProcessing,
  onBack,
  onCommit,
  onDownloadErrors,
}: ImportValidationStepProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Box component="p" sx={{ fontWeight: 500 }}>Validation results</Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {validationResult.validRows} valid,{" "}
            {validationResult.invalidRows} errors
          </Box>
        </div>
        {validationResult.errors.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={onDownloadErrors}
          >
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download errors
          </Button>
        )}
      </Box>

      {validationResult.valid ? (
        <Alert sx={{ borderColor: 'success.main', bgcolor: 'success.light' }}>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          <AlertDescription>
            All rows valid. Ready to import.
          </AlertDescription>
        </Alert>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <ScrollArea sx={{ height: 192, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
            {validationResult.errors.slice(0, 20).map((err, idx) => (
              <Box
                key={idx}
                sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, py: 0.5, fontSize: '0.875rem' }}
              >
                <CancelIcon sx={{ height: 16, width: 16, color: 'error.main', mt: 0.25 }} />
                <span>
                  Row {err.row}: {err.field} - {err.message}
                </span>
              </Box>
            ))}
            {validationResult.errorsTotal > 20 && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                ... and {validationResult.errorsTotal - 20} more errors
              </Box>
            )}
          </ScrollArea>

          {validationResult.errorsTruncated && (
            <Alert>
              <WarningIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Showing a bounded diagnostic sample. Fix and revalidate to
                reveal remaining rows.
              </AlertDescription>
            </Alert>
          )}

          {validationResult.warnings.length > 0 && (
            <Alert>
              <WarningIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                {validationResult.warningsTotal} warnings
                {validationResult.warningsTruncated ? " (sample shown)" : ""}
              </AlertDescription>
            </Alert>
          )}
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 1.5 }}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button
          onClick={onCommit}
          disabled={!validationResult.valid || isProcessing}
        >
          Commit Import
        </Button>
      </Box>
    </Box>
  );
}
