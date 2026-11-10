import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import Box from "@mui/material/Box";

import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/useToast";
import { DateRangePicker } from "./DateRangePicker";
import { DateRange } from "react-day-picker";

interface ExportDataDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  availableFields?: string[];
}

export function ExportDataDialog({
  open,
  onOpenChange,
  title = "Export Data",
  availableFields = ["Name", "Email", "Phone", "Date"],
}: ExportDataDialogProps) {
  const { toast } = useToast();
  const [format, setFormat] = useState<"csv" | "excel" | "pdf">("csv");
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [selectedFields, setSelectedFields] = useState<string[]>(availableFields);
  const [isExporting, setIsExporting] = useState(false);

  const handleFieldToggle = (field: string) => {
    setSelectedFields((prev) =>
      prev.includes(field)
        ? prev.filter((f) => f !== field)
        : [...prev, field]
    );
  };

  const handleExport = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    setIsExporting(true);

    try {
      // Simulate export
      await new Promise((resolve) => setTimeout(resolve, 1500));

      toast({
        title: "Export successful",
        description: `Your ${format.toUpperCase()} file has been downloaded`,
      });

      onOpenChange(false);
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Choose your export format and select the fields to include
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ '& > * + *': { mt: 3 } }}>
          {/* Format Selection */}
          <Box sx={{ '& > * + *': { mt: 1.5 } }}>
            <Label>Export Format</Label>
            <RadioGroup value={format} onValueChange={(v) => setFormat(v as "csv" | "excel" | "pdf")}>
              <Box sx={{ display: 'flex', alignItems: 'center', '& > * + *': { ml: 1 } }}>
                <RadioGroupItem value="csv" id="csv" />
                <Label htmlFor="csv" sx={{ cursor: 'pointer' }}>
                  CSV (Comma-separated values)
                </Label>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', '& > * + *': { ml: 1 } }}>
                <RadioGroupItem value="excel" id="excel" />
                <Label htmlFor="excel" sx={{ cursor: 'pointer' }}>
                  Excel (.xlsx)
                </Label>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', '& > * + *': { ml: 1 } }}>
                <RadioGroupItem value="pdf" id="pdf" />
                <Label htmlFor="pdf" sx={{ cursor: 'pointer' }}>
                  PDF Document
                </Label>
              </Box>
            </RadioGroup>
          </Box>

          {/* Date Range */}
          <Box sx={{ '& > * + *': { mt: 1.5 } }}>
            <Label>Date Range (Optional)</Label>
            <DateRangePicker value={dateRange} onChange={setDateRange} />
          </Box>

          {/* Field Selection */}
          <Box sx={{ '& > * + *': { mt: 1.5 } }}>
            <Label>Fields to Export</Label>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
              {availableFields.map((field) => (
                <Box key={field} sx={{ display: 'flex', alignItems: 'center', '& > * + *': { ml: 1 } }}>
                  <Checkbox
                    id={field}
                    checked={selectedFields.includes(field)}
                    onCheckedChange={() => handleFieldToggle(field)}
                  />
                  <Label htmlFor={field} sx={{ cursor: 'pointer' }}>
                    {field}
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
          <Button
            onClick={() => { void handleExport(); /* handleExport catches its own errors */ }}
            disabled={isExporting || selectedFields.length === 0}
          >
            {isExporting ? (
              <>
                <CircularProgress sx={{  mr: 1, height: '1rem', width: '1rem'  }} />
                Exporting...
              </>
            ) : (
              <>
                <DownloadIcon sx={{ mr: 1, height: '1rem', width: '1rem' }} />
                Export Data
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
