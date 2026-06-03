import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { exportToExcel } from "@/lib/excel-utils";

interface CSVExportButtonProps {
  data: Record<string, unknown>[];
  filename: string;
  entityType: string;
}

export function CSVExportButton({
  data,
  filename,
  entityType,
}: CSVExportButtonProps) {
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    setExporting(true);

    try {
      await exportToExcel(data, filename, entityType);

      toast({
        title: "Export Successful",
        description: `${data.length} records exported successfully`,
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description:
          error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Button
      onClick={handleExport}
      disabled={exporting || data.length === 0}
      variant="outline"
    >
      {exporting ? (
        <>
          <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
          Exporting...
        </>
      ) : (
        <>
          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export to Excel
        </>
      )}
    </Button>
  );
}
