import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import WarningIcon from "@mui/icons-material/Warning";
import { Alert, Box, Button, LinearProgress, Typography } from "@mui/material";
import type { BulkImportJob } from "@/lib/api/imports";
import type { ValidationResult } from "./importTypes";

interface ImportValidationStepProps {
  validationResult: ValidationResult;
  isProcessing: boolean;
  onBack: () => void;
  onCommit: () => void;
  onDownloadErrors: () => void;
  importJob?: BulkImportJob | null;
  onCancel?: () => void;
  onRetry?: () => void;
}

export function ImportValidationStep({
  validationResult,
  isProcessing,
  onBack,
  onCommit,
  onDownloadErrors,
  importJob = null,
  onCancel,
  onRetry,
}: ImportValidationStepProps) {
  const progress = importJob
    ? Math.round((importJob.processedRows / importJob.totalRows) * 100)
    : 0;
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
          <Button variant="outlined" size="small" onClick={onDownloadErrors}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download errors
          </Button>
        )}
      </Box>

      {validationResult.valid ? (
        <Alert sx={{ borderColor: 'success.main', bgcolor: 'success.light' }}>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          All rows valid. Ready to import.
        </Alert>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ maxHeight: 192, overflow: 'auto', border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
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
          </Box>

          {validationResult.errorsTruncated && (
            <Alert>
              <WarningIcon sx={{ height: 16, width: 16 }} />
              Showing a bounded diagnostic sample. Fix and revalidate to reveal remaining rows.
            </Alert>
          )}

          {validationResult.warnings.length > 0 && (
            <Alert>
              <WarningIcon sx={{ height: 16, width: 16 }} />
              {validationResult.warningsTotal} warnings
              {validationResult.warningsTruncated ? " (sample shown)" : ""}
            </Alert>
          )}
        </Box>
      )}

      {importJob && (
        <Alert severity={importJob.status === "completed" ? "success" :
          importJob.status === "completed_with_errors" || importJob.status === "failed" ||
            importJob.status === "reconciliation_required" ? "warning" : "info"}>
          <Typography variant="subtitle2">
            Import status: {importJob.status.split("_").join(" ")}
          </Typography>
          <LinearProgress variant="determinate" value={progress} sx={{ my: 1 }} />
          <Typography variant="body2">
            {importJob.processedRows} of {importJob.totalRows} processed · {importJob.createdRows} created · {importJob.failedRows} failed
          </Typography>
          {importJob.errors.map((error) => (
            <Typography key={`${error.row}:${error.message}`} variant="body2" color="error">
              Source row {error.row}: {error.message}
            </Typography>
          ))}
          {importJob.errorsTruncated && (
            <Typography variant="caption">Showing 50 of {importJob.errorsTotal} durable failures.</Typography>
          )}
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1.5 }}>
        <Button variant="outlined" onClick={onBack} disabled={isProcessing}>
          Back
        </Button>
        {!importJob && (
          <Button variant="contained" onClick={onCommit} disabled={!validationResult.valid || isProcessing}>
            Commit Import
          </Button>
        )}
        {importJob?.canCancel && (
          <Button variant="outlined" color="warning" onClick={onCancel}>Cancel import</Button>
        )}
        {importJob?.canRetry && (
          <Button variant="contained" onClick={onRetry}>Retry safely</Button>
        )}
      </Box>
    </Box>
  );
}
