import { useState } from "react";
import Box from "@mui/material/Box";
import { downloadDayLabel } from "@/lib/utils/download";
import CircularProgress from "@mui/material/CircularProgress";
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
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { cohortExportsBuildEnabled } from "@/lib/cohort-exports/flag";
import { routeClientExportToServerJob } from "@/lib/cohort-exports/client-export-gate";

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
  const [format, setFormat] = useState<"csv" | "excel" | "json">(
    "excel"
  );
  const [isExporting, setIsExporting] = useState(false);
  const { exportToCSV, exportToJSON } = useExport();

  const [selectedSections, setSelectedSections] = useState({
    overview: true,
    attendance: true,
    financial: true,
    students: true,
  });

  const sections = [
    { key: "overview", label: "Overview Statistics", icon: "\u{1F4CA}" },
    { key: "attendance", label: "Attendance Records", icon: "\u2713" },
    { key: "financial", label: "Financial Data", icon: "\u{1F4B0}" },
    { key: "students", label: "Student Analytics", icon: "\u{1F465}" },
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

    const dataToExport = selected.reduce((acc, section) => {
      const data = analyticsData[section as keyof typeof analyticsData];
      if (data && data.length > 0) {
        acc[section] = data;
      }
      return acc;
    }, {} as Record<string, Record<string, unknown>[]>);

    if (Object.keys(dataToExport).length === 0) {
      toast.error("No verified analytics data is available to export");
      return;
    }

    const omitted = selected.filter((section) => !dataToExport[section]);
    if (omitted.length > 0) {
      toast.error(`Cannot export an incomplete report. No verified data for: ${omitted.join(", ")}`);
      return;
    }

    if (format === "csv" && selected.length > 1) {
      toast.error("CSV supports one section at a time. Select one section or use Excel/JSON.");
      return;
    }

    // FR-008: loaded analytics rows are never built into a browser file (any format)
    // when the cohort-export flag is ON; no server purpose exists, so it is refused.
    if (
      cohortExportsBuildEnabled() &&
      (await routeClientExportToServerJob({ label: "Analytics report", server: null }))
    ) {
      onOpenChange(false);
      return;
    }

    setIsExporting(true);

    try {

      const timestamp = downloadDayLabel();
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
            // Add data rows (neutralize formula-injection in string cells)
            data.forEach((row) => {
              worksheet.addRow(
                headers.map((h) => neutralizeSpreadsheetValue(row[h]))
              );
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
        const firstSection = Object.values(dataToExport)[0];
        if (firstSection) {
          await exportToCSV(firstSection, filename);
        } else {
          toast.error("No data to export");
        }
      } else if (format === "json") {
        // Export combined selected sections as a single JSON file
        const combinedData = Object.entries(dataToExport).flatMap(
          ([section, rows]) => rows.map((r) => ({ section, ...r }))
        );
        if (combinedData.length > 0) {
          await exportToJSON(combinedData, filename);
        } else {
          toast.error("No data to export");
        }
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
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Export Analytics Report</DialogTitle>
            <DialogDescription>
              Select the sections you want to include in your report
            </DialogDescription>
          </DialogHeader>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Export Format</Label>
              <Select
                value={format}
                onValueChange={(value) =>
                  setFormat(value as "csv" | "excel" | "json")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="excel">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TableChartIcon sx={{ height: 16, width: 16 }} />
                      Excel (.xlsx) - Multi-sheet
                    </Box>
                  </SelectItem>
                  <SelectItem value="csv">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TableChartIcon sx={{ height: 16, width: 16 }} />
                      CSV (.csv) - Single sheet
                    </Box>
                  </SelectItem>
                  <SelectItem value="json">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <InsertDriveFileIcon sx={{ height: 16, width: 16 }} />
                      JSON (.json)
                    </Box>
                  </SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label>Select Sections</Label>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {sections.map(({ key, label, icon }) => (
                  <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Checkbox
                      id={key}
                      checked={
                        selectedSections[key as keyof typeof selectedSections]
                      }
                      onCheckedChange={() => handleToggleSection(key)}
                    />
                    <Label
                      htmlFor={key}
                      sx={{ fontSize: '0.875rem', fontWeight: 400, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1 }}
                    >
                      <span>{icon}</span>
                      {label}
                    </Label>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={() => { void handleExport(); }} disabled={isExporting}>
              {isExporting ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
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
