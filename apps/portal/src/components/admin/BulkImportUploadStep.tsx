import { RefObject } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import type { ValidationIssue } from "./hooks/useBulkImport";

export interface BulkImportUploadStepProps {
  file: File | null;
  fileInputRef: RefObject<HTMLInputElement>;
  isImporting: boolean;
  validationErrors: ValidationIssue[];
  onDownloadTemplate: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function BulkImportUploadStep({
  file,
  fileInputRef,
  isImporting,
  validationErrors,
  onDownloadTemplate,
  onFileUpload,
}: BulkImportUploadStepProps) {
  return (
    <>
      {/* Download Template */}
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, bgcolor: 'action.hover' }}>
        <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Step 1: Download Template</Box>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
          Download the template and fill in user details
        </Box>
        <Button
          variant="outline"
          onClick={onDownloadTemplate}
          sx={{ width: '100%' }}
        >
          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Download Template
        </Button>
      </Box>

      {/* Upload File */}
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
        <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Step 2: Upload Completed File</Box>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
          Upload your file with user data (Excel or CSV)
        </Box>
        <Box sx={{ borderRadius: 2, p: 3, textAlign: 'center', border: '2px dashed', borderColor: 'divider' }}>
          <UploadIcon sx={{ mx: 'auto', height: 32, width: 32, color: 'text.secondary', mb: 1 }} />
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
            {file ? file.name : "Click to upload or drag and drop"}
          </Box>
          <Box component="input"
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={onFileUpload}
            disabled={isImporting}
            sx={{ display: 'none' }}
            ref={fileInputRef}
            aria-label="Upload user data file"
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
          >
            Select File
          </Button>
        </Box>
      </Box>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>
              Found {validationErrors.length} validation errors:
            </Box>
            <ScrollArea sx={{ height: 128 }}>
              <Box component="ul" sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {validationErrors.map((validationError, index) => (
                  <li
                    key={`validation-error-${validationError.row}-${index}`}
                  >
                    Row {validationError.row}:{" "}
                    {String(validationError.message || "Validation error")}
                  </li>
                ))}
              </Box>
            </ScrollArea>
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
