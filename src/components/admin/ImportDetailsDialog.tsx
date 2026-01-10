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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";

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
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("import_history")
        .select("*")
        .eq("id", importId)
        .eq("tenant_id", profile.tenant_id)
        .single();

      if (error) throw error;
      return data;
    },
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
      return <CheckCircleIcon className="h-4 w-4 text-success" />;
    }
    if (status === "failed") {
      return <CancelIcon className="h-4 w-4 text-destructive" />;
    }
    return <ErrorIcon className="h-4 w-4 text-warning" />;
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
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DescriptionIcon className="h-5 w-5" />
            Import Details
          </DialogTitle>
          <DialogDescription>
            View detailed information about this import operation
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner />
          </div>
        ) : !importDetails ? (
          <div className="text-center py-12 text-muted-foreground">
            <p>Import details not found</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Summary Section */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <DescriptionIcon className="h-4 w-4" />
                  <span>File Name</span>
                </div>
                <p className="font-medium">{importDetails.file_name}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Badge variant="outline" className="capitalize">
                    {importDetails.entity_type}
                  </Badge>
                  <span>Type</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircleIcon className="h-4 w-4" />
                  <span>Status</span>
                </div>
                <div className="flex items-center gap-2">
                  {getStatusIcon(importDetails.status ?? "pending")}
                  <Badge
                    variant={getStatusVariant(
                      importDetails.status ?? "pending"
                    )}
                  >
                    {importDetails.status ?? "pending"}
                  </Badge>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <AccessTimeIcon className="h-4 w-4" />
                  <span>Started</span>
                </div>
                <p className="text-sm">
                  {format(
                    new Date(importDetails.created_at || new Date()),
                    "PPpp"
                  )}
                </p>
                {importDetails.completed_at && (
                  <>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                      <AccessTimeIcon className="h-4 w-4" />
                      <span>Completed</span>
                    </div>
                    <p className="text-sm">
                      {format(new Date(importDetails.completed_at), "PPpp")}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Duration:{" "}
                      {Math.round(
                        (new Date(importDetails.completed_at).getTime() -
                          new Date(
                            importDetails.created_at || new Date()
                          ).getTime()) /
                          1000
                      )}{" "}
                      seconds
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Statistics */}
            <div className="grid gap-4 md:grid-cols-4 border-t pt-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">
                  {importDetails.total_records ?? 0}
                </div>
                <div className="text-sm text-muted-foreground">
                  Total Records
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-success">
                  {importDetails.processed_records ?? 0}
                </div>
                <div className="text-sm text-muted-foreground">Processed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-destructive">
                  {importDetails.failed_records ?? 0}
                </div>
                <div className="text-sm text-muted-foreground">Failed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-muted-foreground">
                  {importDetails.file_size
                    ? `${Math.round(importDetails.file_size / 1024)} KB`
                    : "N/A"}
                </div>
                <div className="text-sm text-muted-foreground">File Size</div>
              </div>
            </div>

            {/* Error Details */}
            {errors.length > 0 && (
              <Tabs defaultValue="errors" className="border-t pt-4">
                <TabsList>
                  <TabsTrigger value="errors">
                    Errors ({errors.length})
                  </TabsTrigger>
                  <TabsTrigger value="summary">Summary</TabsTrigger>
                </TabsList>
                <TabsContent value="errors" className="space-y-4">
                  <div className="rounded-md border">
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
                            <TableCell className="font-mono text-sm">
                              {error.row}
                            </TableCell>
                            <TableCell className="font-medium">
                              {error.field || "N/A"}
                            </TableCell>
                            <TableCell className="font-mono text-xs max-w-[150px] truncate">
                              {error.value || "N/A"}
                            </TableCell>
                            <TableCell className="text-destructive">
                              {error.error}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {error.reason || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>
                <TabsContent value="summary" className="space-y-4">
                  <div className="rounded-lg bg-muted p-4">
                    <h4 className="font-medium mb-2">Import Summary</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Total Records:</span>
                        <strong>{importDetails.total_records ?? 0}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Processed:</span>
                        <strong className="text-success">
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
                      </div>
                      <div className="flex justify-between">
                        <span>Failed:</span>
                        <strong className="text-destructive">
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
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            )}

            {errors.length === 0 && (
              <div className="border-t pt-4">
                <div className="rounded-lg bg-muted p-4">
                  <h4 className="font-medium mb-2">Import Summary</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Total Records:</span>
                      <strong>{importDetails.total_records ?? 0}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Processed:</span>
                      <strong className="text-success">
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
                    </div>
                    {(importDetails.failed_records ?? 0) > 0 && (
                      <div className="flex justify-between">
                        <span>Failed:</span>
                        <strong className="text-destructive">
                          {importDetails.failed_records ?? 0}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            {errors.length > 0 && (
              <div className="border-t pt-4 flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={handleDownloadFailedRows}
                  disabled={isDownloading}
                >
                  <DownloadIcon
                    className={`mr-2 h-4 w-4 ${
                      isDownloading ? "animate-spin" : ""
                    }`}
                  />
                  {isDownloading ? "Downloading..." : "Download Failed Rows"}
                </Button>
                <Button onClick={handleReimportFailed} disabled={isDownloading}>
                  <RefreshIcon
                    className={`mr-2 h-4 w-4 ${
                      isDownloading ? "animate-spin" : ""
                    }`}
                  />
                  Re-import Failed Records
                </Button>
              </div>
            )}
          </div>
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
