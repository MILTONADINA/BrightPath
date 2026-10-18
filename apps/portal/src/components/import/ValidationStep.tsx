/**
 * Step 4: Validation results and import trigger + completion view.
 */

import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import type { ValidationError, ImportResult } from "./ImportWizard.types";

interface ValidationStepProps {
  totalRows: number;
  validationErrors: ValidationError[];
  onDownloadErrors: () => Promise<void>;
  onImport: () => Promise<void>;
  onBack: () => void;
}

export function ValidationStep({
  totalRows,
  validationErrors,
  onDownloadErrors,
  onImport,
  onBack,
}: ValidationStepProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Box component="p" sx={{ fontWeight: 500 }}>
            Validation results
          </Box>
          <Box
            component="p"
            sx={{ fontSize: "0.875rem", color: "text.secondary" }}
          >
            {totalRows - validationErrors.length} valid,{" "}
            {validationErrors.length} errors
          </Box>
        </Box>
        {validationErrors.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => { void onDownloadErrors(); }}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download errors
          </Button>
        )}
      </Box>

      {validationErrors.length === 0 ? (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            p: 2,
            bgcolor: "success.light",
            borderRadius: 2,
          }}
        >
          <CheckCircleIcon sx={{ height: 20, width: 20, color: "success.main" }} />
          <Box component="span" sx={{ fontSize: "0.875rem" }}>
            All rows valid. Ready to import.
          </Box>
        </Box>
      ) : (
        <Box
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            p: 2,
            maxHeight: 256,
            overflowY: "auto",
          }}
        >
          {validationErrors.slice(0, 10).map((error) => (
            <Box
              key={error.row}
              sx={{
                display: "flex",
                alignItems: "flex-start",
                gap: 1.5,
                py: 1,
                borderBottom: 1,
                borderColor: "divider",
                "&:last-child": { borderBottom: 0 },
              }}
            >
              <ErrorIcon
                sx={{ height: 16, width: 16, color: "error.main", mt: 0.25 }}
              />
              <Box sx={{ flex: 1, fontSize: "0.875rem" }}>
                <Box component="span" sx={{ fontWeight: 500 }}>
                  Row {error.row}:
                </Box>{" "}
                {error.errors.join(", ")}
              </Box>
            </Box>
          ))}
          {validationErrors.length > 10 && (
            <Box
              component="p"
              sx={{ fontSize: "0.75rem", color: "text.secondary", mt: 1 }}
            >
              ... and {validationErrors.length - 10} more errors
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ display: "flex", gap: 1.5, pt: 2 }}>
        <Button variant="outline" onClick={onBack}>
          Back to preview
        </Button>
        <Button
          onClick={() => { void onImport(); }}
          disabled={totalRows === validationErrors.length}
        >
          Import {totalRows - validationErrors.length} rows
        </Button>
      </Box>
    </Box>
  );
}

interface CompleteStepProps {
  importResult: ImportResult;
  onReset: () => void;
}

export function CompleteStep({ importResult, onReset }: CompleteStepProps) {
  return (
    <Box
      sx={{
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        gap: 2,
      }}
    >
      {importResult.failed > 0 ? (
        <ErrorIcon sx={{ mx: "auto", height: 64, width: 64, color: "error.main" }} />
      ) : (
        <CheckCircleIcon sx={{ mx: "auto", height: 64, width: 64, color: "success.main" }} />
      )}
      <Box>
        <Box component="p" sx={{ fontWeight: 600, fontSize: "1.125rem" }}>
          {importResult.failed > 0 ? "Import completed with errors" : "Import complete"}
        </Box>
        <Box
          component="p"
          sx={{ fontSize: "0.875rem", color: "text.secondary", mt: 0.5 }}
        >
          {importResult.success} records imported successfully
          {importResult.failed > 0 && `, ${importResult.failed} failed`}
        </Box>
      </Box>
      {importResult.errors && importResult.errors.length > 0 && (
        <Box sx={{ textAlign: "left", border: 1, borderColor: "error.light", borderRadius: 2, p: 2 }}>
          {importResult.errors.map((error, index) => (
            <Box key={`${error.row ?? index}-${error.error ?? index}`} sx={{ fontSize: "0.875rem", py: 0.5 }}>
              Row {error.row ?? index + 1}: {error.error || error.errors?.join(", ") || "Import failed"}
            </Box>
          ))}
        </Box>
      )}
      <Button onClick={onReset}>Import another file</Button>
    </Box>
  );
}
