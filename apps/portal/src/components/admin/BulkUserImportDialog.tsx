import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";
import { useBulkImport } from "./hooks/useBulkImport";
import { BulkImportUploadStep } from "./BulkImportUploadStep";
import { BulkImportPreviewStep } from "./BulkImportPreviewStep";
import { BulkImportMappingStep } from "./BulkImportMappingStep";

interface BulkUserImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BulkUserImportDialog({
  open,
  onOpenChange,
}: BulkUserImportDialogProps) {
  const {
    fileInputRef,
    file,
    progress,
    result,
    validationErrors,
    previewData,
    showPreview,
    showCredentials,
    importMutation,
    downloadTemplate,
    handleFileUpload,
    handleConfirmImport,
    downloadErrors,
    downloadCredentials,
    handleClose,
    cancelPreview,
  } = useBulkImport(onOpenChange);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ width: 'calc(100%-1rem)', maxWidth: { sm: '900px' }, maxHeight: '95vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Bulk User Import</DialogTitle>
          <DialogDescription>
            Import multiple users at once using an Excel or CSV file. Preview
            and validate before importing.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <BulkImportUploadStep
            file={file}
            fileInputRef={fileInputRef}
            isImporting={importMutation.isPending}
            validationErrors={validationErrors}
            onDownloadTemplate={downloadTemplate}
            onFileUpload={handleFileUpload}
          />

          <BulkImportMappingStep
            isImporting={importMutation.isPending}
            progress={progress}
            result={result}
            showCredentials={showCredentials}
            onDownloadErrors={downloadErrors}
            onDownloadCredentials={downloadCredentials}
          />

          {showPreview && previewData && (
            <BulkImportPreviewStep
              previewData={previewData}
              onConfirmImport={handleConfirmImport}
              onCancel={cancelPreview}
            />
          )}
        </Box>

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
          <Button variant="outline" onClick={handleClose}>
            {result ? "Close" : "Cancel"}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
