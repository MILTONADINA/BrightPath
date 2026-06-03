import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import type { ValidationResult } from "./gradeValidation";

interface ValidationResultsPanelProps {
  validationResult: ValidationResult;
}

export function ValidationResultsPanel({ validationResult }: ValidationResultsPanelProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Errors */}
      {validationResult.errors.length > 0 && (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontWeight: 600 }}>
                {validationResult.errors.length} Error
                {validationResult.errors.length > 1 ? "s" : ""} Found
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, overflowY: 'auto', maxHeight: 192 }}>
                {validationResult.errors.map((error, idx) => (
                  <Box
                    key={idx}
                    sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5, pb: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}
                  >
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      Row {error.row}: {error.message}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', opacity: 0.9 }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>Field:</Box>{" "}
                      {error.field} |
                      <Box component="span" sx={{ fontWeight: 500 }}> Value:</Box>{" "}
                      {String(error.value || "")}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', p: 1, borderRadius: 1, bgcolor: 'error.50' }}>
                      {error.suggestion}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </AlertDescription>
        </Alert>
      )}

      {/* Warnings */}
      {validationResult.warnings.length > 0 && (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontWeight: 600 }}>
                {validationResult.warnings.length} Warning
                {validationResult.warnings.length > 1 ? "s" : ""}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, overflowY: 'auto', maxHeight: 128 }}>
                {validationResult.warnings.map((warning, idx) => (
                  <Box key={idx} sx={{ fontSize: '0.875rem' }}>
                    <p>
                      Row {warning.row}: {warning.message}
                    </p>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {warning.suggestion}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </AlertDescription>
        </Alert>
      )}

      {/* Success Summary */}
      {validationResult.valid && validationResult.data.length > 0 && (
        <Alert>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          <AlertDescription>
            <Box component="p" sx={{ fontWeight: 600, color: 'success.main' }}>
              Ready to import {validationResult.data.length} grade
              {validationResult.data.length > 1 ? "s" : ""}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
              All grades have been validated and cleaned. Click "Import Grades" to proceed.
            </Box>
          </AlertDescription>
        </Alert>
      )}
    </Box>
  );
}
