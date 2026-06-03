import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";
import type { PreviewData } from "./hooks/useBulkImport";

export interface BulkImportPreviewStepProps {
  previewData: PreviewData;
  onConfirmImport: () => void;
  onCancel: () => void;
}

export function BulkImportPreviewStep({
  previewData,
  onConfirmImport,
  onCancel,
}: BulkImportPreviewStepProps) {
  const errorCount = previewData.validationIssues.filter(
    (i) => i.severity === "error"
  ).length;
  const warningCount = previewData.validationIssues.filter(
    (i) => i.severity === "warning"
  ).length;
  const hasErrors = errorCount > 0;

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="h4" sx={{ fontWeight: 500 }}>Import Preview</Box>
        <Badge
          variant={hasErrors ? "destructive" : "default"}
        >
          {previewData.validUsers.length} users ready
        </Badge>
      </Box>

      {previewData.validationIssues.length > 0 && (
        <Alert
          variant={
            previewData.validationIssues.some(
              (i) => i.severity === "error"
            )
              ? "destructive"
              : "default"
          }
        >
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>
              Found {errorCount} errors and {warningCount} warnings
            </Box>
            <ScrollArea sx={{ height: 160 }}>
              <Box component="ul" sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {previewData.validationIssues.map((issue, index) => (
                  <li
                    key={`preview-issue-${issue.row}-${issue.field}-${index}`}
                  >
                    <Badge
                      variant={
                        issue.severity === "error"
                          ? "destructive"
                          : "secondary"
                      }
                      sx={{ mr: 1 }}
                    >
                      Row {issue.row}
                    </Badge>
                    <strong>{issue.field}:</strong> {issue.message}
                  </li>
                ))}
              </Box>
            </ScrollArea>
          </AlertDescription>
        </Alert>
      )}

      {previewData.principalExists && previewData.principalInImport && (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            A principal already exists for this school. Users with
            principal role will not be imported.
          </AlertDescription>
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'success.light' }}>
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Valid Users
          </Box>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {previewData.validUsers.length - errorCount}
          </Box>
        </Box>
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'error.light' }}>
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Errors</Box>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
            {errorCount}
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button
          onClick={onConfirmImport}
          disabled={hasErrors}
        >
          <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Confirm & Import
        </Button>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </Box>
    </Box>
  );
}
