import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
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
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { fetchImportDetails } from "@/lib/api/imports";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import { Box } from "@mui/material";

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

export function ImportDetailsDialog({
  importId,
  open,
  onOpenChange,
}: ImportDetailsDialogProps) {
  const { profile } = useAuth();
  const [isDownloading, setIsDownloading] = useState(false);

  // Fetch import details
  const { data: importDetails, isLoading } = useQuery({
    queryKey: ["import-details", importId],
    queryFn: () => fetchImportDetails(importId),
    enabled: open && !!importId && !!profile?.tenant_id,
  });

  // Parse error details
  const errorDetails = importDetails?.error_details as
    | { errors?: ImportError[] }
    | null
    | undefined;

  const errors = errorDetails?.errors || [];

  const getStatusVariant = (
    status: string
  ): "default" | "destructive" | "secondary" => {
    if (status === "completed") return "default";
    if (status === "failed") return "destructive";
    return "secondary";
  };

  const getStatusIcon = (status: string) => {
    if (status === "completed") {
      return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    }
    if (status === "failed") {
      return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    }
    return <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
  };

  // Download failed rows as CSV for re-import
  const handleDownloadFailedRows = async () => {
    if (!importDetails || errors.length === 0) {
      toast.error("No failed rows to download");
      return;
    }

    setIsDownloading(true);
    try {
      // Create CSV with error information
      const csvData = errors.map((error) => ({
        Row: error.row,
        Field: error.field || "N/A",
        Value: error.value || "N/A",
        Error: error.error,
        Reason: error.reason || "N/A",
      }));

      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `failed_rows_${importDetails.entity_type}_${timestamp}`;
      await exportToExcel(csvData, filename, "Failed Rows");

      toast.success(
        "Failed rows downloaded. Fix the errors and re-upload the file."
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to download";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to download error CSV:", error);
      toast.error(`Failed to download: ${errorMessage}`);
    } finally {
      setIsDownloading(false);
    }
  };

  // Re-import failed records (opens import wizard with pre-filled data)
  const handleReimportFailed = async () => {
    if (!importDetails || errors.length === 0) {
      toast.error("No failed rows to re-import");
      return;
    }

    toast.info(
      "Please download the failed rows CSV, fix the errors, and re-upload through the Bulk Import wizard. The re-import will only process the fixed rows."
    );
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
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
            <LoadingSpinner />
          </Box>
        ) : !importDetails ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <p>Import details not found</p>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Summary Section */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <DescriptionIcon sx={{ height: 16, width: 16 }} />
                  <span>File Name</span>
                </Box>
                <Box component="p" sx={{ fontWeight: 500 }}>{importDetails.file_name}</Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
                    {importDetails.entity_type}
                  </Badge>
                  <span>Type</span>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                  <span>Status</span>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {getStatusIcon(importDetails.status ?? "pending")}
                  <Badge
                    variant={getStatusVariant(
                      importDetails.status ?? "pending"
                    )}
                  >
                    {importDetails.status ?? "pending"}
                  </Badge>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                  <span>Started</span>
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  {format(
                    new Date(importDetails.created_at || new Date()),
                    "PPpp"
                  )}
                </Box>
                {importDetails.completed_at && (
                  <>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                      <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                      <span>Completed</span>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>
                      {format(new Date(importDetails.completed_at), "PPpp")}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      Duration:{" "}
                      {Math.round(
                        (new Date(importDetails.completed_at).getTime() -
                          new Date(
                            importDetails.created_at || new Date()
                          ).getTime()) /
                          1000
                      )}{" "}
                      seconds
                    </Box>
                  </>
                )}
              </Box>
            </Box>

            {/* Statistics */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' }, borderTop: 1, borderColor: 'divider', pt: 2 }}>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
                  {importDetails.total_records ?? 0}
                </Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Total Records
                </Box>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                  {importDetails.processed_records ?? 0}
                </Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Processed</Box>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
                  {importDetails.failed_records ?? 0}
                </Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Failed</Box>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.secondary' }}>
                  {importDetails.file_size
                    ? `${Math.round(importDetails.file_size / 1024)} KB`
                    : "N/A"}
                </Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>File Size</Box>
              </Box>
            </Box>

            {/* Error Details */}
            {errors.length > 0 && (
              <Tabs defaultValue="errors" sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
                <TabsList>
                  <TabsTrigger value="errors">
                    Errors ({errors.length})
                  </TabsTrigger>
                  <TabsTrigger value="summary">Summary</TabsTrigger>
                </TabsList>
                <TabsContent value="errors" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Row</TableHead>
                          <TableHead>Field</TableHead>
                          <TableHead>Value</TableHead>
                          <TableHead>Error</TableHead>
                          <TableHead>Reason</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {errors.map((error, index) => (
                          <TableRow key={`${error.row}-${error.field || 'unknown'}-${index}`}>
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                              {error.row}
                            </TableCell>
                            <TableCell sx={{ fontWeight: 500 }}>
                              {error.field || "N/A"}
                            </TableCell>
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {error.value || "N/A"}
                            </TableCell>
                            <TableCell sx={{ color: 'error.main' }}>
                              {error.error}
                            </TableCell>
                            <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                              {error.reason || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                </TabsContent>
                <TabsContent value="summary" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2 }}>
                    <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Import Summary</Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Total Records:</span>
                        <strong>{importDetails.total_records ?? 0}</strong>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Processed:</span>
                        <strong sx={{ color: 'success.main' }}>
                          {importDetails.processed_records ?? 0} (
                          {(importDetails.total_records ?? 0) > 0
                            ? Math.round(
                                ((importDetails.processed_records ?? 0) /
                                  (importDetails.total_records ?? 1)) *
                                  100
                              )
                            : 0}
                          %)
                        </strong>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Failed:</span>
                        <strong sx={{ color: 'error.main' }}>
                          {importDetails.failed_records ?? 0} (
                          {(importDetails.total_records ?? 0) > 0
                            ? Math.round(
                                ((importDetails.failed_records ?? 0) /
                                  (importDetails.total_records ?? 1)) *
                                  100
                              )
                            : 0}
                          %)
                        </strong>
                      </Box>
                    </Box>
                  </Box>
                </TabsContent>
              </Tabs>
            )}

            {errors.length === 0 && (
              <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
                <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2 }}>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Import Summary</Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Total Records:</span>
                      <strong>{importDetails.total_records ?? 0}</strong>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Processed:</span>
                      <strong sx={{ color: 'success.main' }}>
                        {importDetails.processed_records ?? 0} (
                        {(importDetails.total_records ?? 0) > 0
                          ? Math.round(
                              ((importDetails.processed_records ?? 0) /
                                (importDetails.total_records ?? 1)) *
                                100
                            )
                          : 0}
                        %)
                      </strong>
                    </Box>
                    {(importDetails.failed_records ?? 0) > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Failed:</span>
                        <strong sx={{ color: 'error.main' }}>
                          {importDetails.failed_records ?? 0}
                        </strong>
                      </Box>
                    )}
                  </Box>
                </Box>
              </Box>
            )}

            {/* Action Buttons */}
            {errors.length > 0 && (
              <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                <Button
                  variant="outline"
                  onClick={handleDownloadFailedRows}
                  disabled={isDownloading}
                >
                  <DownloadIcon
                    sx={{ mr: 1, height: 16, width: 16, ...(isDownloading && { animation: 'spin 1s linear infinite' }) }}
                  />
                  {isDownloading ? "Downloading..." : "Download Failed Rows"}
                </Button>
                <Button onClick={handleReimportFailed} disabled={isDownloading}>
                  <RefreshIcon
                    sx={{ mr: 1, height: 16, width: 16, ...(isDownloading && { animation: 'spin 1s linear infinite' }) }}
                  />
                  Re-import Failed Records
                </Button>
              </Box>
            )}
          </Box>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
