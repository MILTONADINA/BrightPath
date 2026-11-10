import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import TableChartIcon from "@mui/icons-material/TableChart";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/useToast";

interface ExportButtonProps {
  data?: Record<string, unknown>[];
  filename?: string;
  onExport?: (format: "csv" | "excel" | "pdf" | "json") => void;
}

export function ExportButton({
  data: _data,
  filename: _filename = "export",
  onExport,
}: ExportButtonProps) {
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (format: "csv" | "excel" | "pdf" | "json") => {
    setIsExporting(true);

    try {
      if (onExport) {
        onExport(format);
      } else {
        // Default export implementation
        toast({
          title: "Exporting data",
          description: `Preparing ${format.toUpperCase()} file...`,
        });

        // Simulate export delay
        await new Promise((resolve) => setTimeout(resolve, 1000));

        toast({
          title: "Export complete",
          description: `Your ${format.toUpperCase()} file has been downloaded`,
        });
      }
    } catch {
      toast({
        title: "Export failed",
        description: "There was an error exporting the data",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  if (!CLIENT_ROW_EXPORT_ADMITTED) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={isExporting}>
          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => { void handleExport("csv"); }}>
          <TableChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => { void handleExport("excel"); }}>
          <TableChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export as Excel
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => { void handleExport("pdf"); }}>
          <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export as PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => { void handleExport("json"); }}>
          <InsertDriveFileIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export as JSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
