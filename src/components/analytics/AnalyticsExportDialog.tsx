import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import TableChartIcon from "@mui/icons-material/TableChart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useExport } from "@/hooks/useExport";
import { toast } from "sonner";
import { FeatureGate } from "@/components/ui/FeatureGate";

interface AnalyticsExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analyticsData: {
    overview?: Record<string, unknown>[];
    academic?: Record<string, unknown>[];
    attendance?: Record<string, unknown>[];
    financial?: Record<string, unknown>[];
    students?: Record<string, unknown>[];
  };
}

export function AnalyticsExportDialog({
  open,
  onOpenChange,
  analyticsData,
}: AnalyticsExportDialogProps) {
  const [format, setFormat] = useState<"csv" | "excel" | "pdf" | "json">(
    "excel"
  );
  const [isExporting, setIsExporting] = useState(false);
  const { exportToCSV, exportToJSON } = useExport();

  const [selectedSections, setSelectedSections] = useState({
    overview: true,
    academic: true,
    attendance: true,
    financial: true,
    students: true,
  });

  const sections = [
    { key: "overview", label: "Overview Statistics", icon: "📊" },
    { key: "academic", label: "Academic Performance", icon: "📚" },
    { key: "attendance", label: "Attendance Records", icon: "✓" },
    { key: "financial", label: "Financial Data", icon: "💰" },
    { key: "students", label: "Student Analytics", icon: "👥" },
  ] as const;

  const handleToggleSection = (key: string) => {
    setSelectedSections((prev) => ({
      ...prev,
      [key]: !prev[key as keyof typeof prev],
    }));
  };

  const handleExport = async () => {
    const selected = Object.entries(selectedSections)
      .filter(([_, included]) => included)
      .map(([key]) => key);

    if (selected.length === 0) {
      toast.error("Please select at least one section to export");
      return;
    }

    setIsExporting(true);

    try {
      const dataToExport = selected.reduce((acc, section) => {
        const data = analyticsData[section as keyof typeof analyticsData];
        if (data && data.length > 0) {
          acc[section] = data;
        }
        return acc;
      }, {} as Record<string, Record<string, unknown>[]>);

      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `analytics_report_${timestamp}`;

      if (format === "excel") {
        // Create multi-sheet Excel workbook using ExcelJS
        const ExcelJS = await import("exceljs");
        const workbook = new ExcelJS.Workbook();

        Object.entries(dataToExport).forEach(([sheetName, data]) => {
          const worksheet = workbook.addWorksheet(sheetName);
          if (data.length > 0) {
            // Add headers
            const headers = Object.keys(data[0]);
            worksheet.addRow(headers);
            // Add data rows
            data.forEach((row) => {
              worksheet.addRow(headers.map((h) => row[h]));
            });
          }
        });

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filename}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Excel report exported successfully");
      } else if (format === "csv") {
        // Export first selected section as CSV
        const firstSection = Object.values(dataToExport)[0];
        if (firstSection) {
          exportToCSV(firstSection, filename);
        }
        // Export combined selected sections as JSON
        const combinedData = Object.entries(dataToExport).flatMap(
          ([section, rows]) => rows.map((r) => ({ section, ...r }))
        );
        exportToJSON(combinedData, filename);
        // Trigger print dialog for PDF
        window.print();
        toast.success("Opening print dialog...");
      }

      onOpenChange(false);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Export error:", error);
      toast.error("Failed to export report");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <FeatureGate featureKey="custom_reports">
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Export Analytics Report</DialogTitle>
            <DialogDescription>
              Select the sections you want to include in your report
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label>Export Format</Label>
              <Select
                value={format}
                onValueChange={(value) =>
                  setFormat(value as "csv" | "excel" | "json" | "pdf")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="excel">
                    <div className="flex items-center gap-2">
                      <TableChartIcon className="h-4 w-4" />
                      Excel (.xlsx) - Multi-sheet
                    </div>
                  </SelectItem>
                  <SelectItem value="csv">
                    <div className="flex items-center gap-2">
                      <TableChartIcon className="h-4 w-4" />
                      CSV (.csv) - Single sheet
                    </div>
                  </SelectItem>
                  <SelectItem value="json">
                    <div className="flex items-center gap-2">
                      <InsertDriveFileIcon className="h-4 w-4" />
                      JSON (.json)
                    </div>
                  </SelectItem>
                  <SelectItem value="pdf">
                    <div className="flex items-center gap-2">
                      <DescriptionIcon className="h-4 w-4" />
                      PDF (Print)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label>Select Sections</Label>
              <div className="space-y-2">
                {sections.map(({ key, label, icon }) => (
                  <div key={key} className="flex items-center space-x-2">
                    <Checkbox
                      id={key}
                      checked={
                        selectedSections[key as keyof typeof selectedSections]
                      }
                      onCheckedChange={() => handleToggleSection(key)}
                    />
                    <Label
                      htmlFor={key}
                      className="text-sm font-normal cursor-pointer flex items-center gap-2"
                    >
                      <span>{icon}</span>
                      {label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleExport} disabled={isExporting}>
              {isExporting ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                "Export Report"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FeatureGate>
  );
}
