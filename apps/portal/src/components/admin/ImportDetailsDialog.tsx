import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { fetchImportDetails } from "@/lib/api/imports";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import { Box } from "@mui/material";
import { ImportSummarySection, ImportSummaryBox } from "./ImportSummarySection";
import { ImportErrorsTable } from "./ImportErrorsTable";
import { ErrorState } from "@/components/shared/ErrorState";

interface ImportDetailsDialogProps {
  importId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ImportError {
  row: number;
  field?: string;
  value?: string;
  error: string;
  reason?: string;
}

export function ImportDetailsDialog({ importId, open, onOpenChange }: ImportDetailsDialogProps) {
  const { profile } = useAuth();
  const [isDownloading, setIsDownloading] = useState(false);

  const { data: importDetails, isLoading, error, refetch } = useQuery({
    queryKey: ["import-details", importId],
    queryFn: () => fetchImportDetails(importId),
    enabled: open && !!importId && !!profile?.tenant_id,
  });

  const errorDetails = importDetails?.error_details as { errors?: ImportError[] } | null | undefined;
  const errors = errorDetails?.errors || [];

  const getStatusVariant = (status: string): "default" | "destructive" | "secondary" => {
    if (status === "completed") return "default";
    if (status === "failed") return "destructive";
    return "secondary";
  };

  const getStatusIcon = (status: string) => {
    if (status === "completed") return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    if (status === "failed") return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    return <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
  };

  const handleDownloadFailedRows = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    if (!importDetails || errors.length === 0) {
      toast.error("No failed rows to download");
      return;
    }
    setIsDownloading(true);
    try {
      const csvData = errors.map((error) => ({
        Row: error.row, Field: error.field || "N/A", Value: error.value || "N/A",
        Error: error.error, Reason: error.reason || "N/A",
      }));
      const timestamp = new Date().toISOString().split("T")[0];
      await exportToExcel(csvData, `failed_rows_${importDetails.entity_type}_${timestamp}`, "Failed Rows");
      toast.success("Failed rows downloaded. Fix the errors and re-upload the file.");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to download";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to download error CSV:", error);
      toast.error(`Failed to download: ${errorMessage}`);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleReimportFailed = async () => {
    if (!importDetails || errors.length === 0) {
      toast.error("No failed rows to re-import");
      return;
    }
    toast.info("Please download the failed rows CSV, fix the errors, and re-upload through the Bulk Import wizard.");
    await handleDownloadFailedRows();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '800px' }, maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Import Details
          </DialogTitle>
          <DialogDescription>
            View detailed information about this import operation
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}><LoadingSpinner /></Box>
        ) : error ? (
          <ErrorState error={error} title="Import details unavailable" retry={() => void refetch()} />
        ) : !importDetails ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><p>Import details not found</p></Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <ImportSummarySection
              importDetails={importDetails}
              getStatusIcon={getStatusIcon}
              getStatusVariant={getStatusVariant}
            />

            <ImportErrorsTable
              errors={errors}
              totalRecords={importDetails.total_records ?? 0}
              processedRecords={importDetails.processed_records ?? 0}
              failedRecords={importDetails.failed_records ?? 0}
              onDownloadFailedRows={() => { void handleDownloadFailedRows(); }}
              onReimportFailed={() => { void handleReimportFailed(); }}
              isDownloading={isDownloading}
            />

            {errors.length === 0 && (
              <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
                <ImportSummaryBox importDetails={importDetails} />
              </Box>
            )}
          </Box>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
