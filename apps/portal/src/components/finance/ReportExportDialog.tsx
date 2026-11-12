import DownloadIcon from "@mui/icons-material/Download";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface ReportExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exportFormat: "excel" | "csv";
  onExportFormatChange: (format: "excel" | "csv") => void;
  dateRange: { start: string; end: string };
  onDateRangeChange: (range: { start: string; end: string }) => void;
  isLoadingInvoices: boolean;
  isLoadingPayments: boolean;
  invoiceCount: number | undefined;
  invoicesError: unknown;
  onRetryInvoices: () => void;
  paymentsError: unknown;
  onRetryPayments: () => void;
  isExporting: boolean;
  onExport: () => void;
}

export function ReportExportDialog({
  open,
  onOpenChange,
  exportFormat,
  onExportFormatChange,
  dateRange,
  onDateRangeChange,
  isLoadingInvoices,
  isLoadingPayments,
  invoiceCount,
  invoicesError,
  onRetryInvoices,
  paymentsError,
  onRetryPayments,
  isExporting,
  onExport,
}: ReportExportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Export Finance Report</DialogTitle>
          <DialogDescription>
            Export invoices, payments, and financial data in your preferred format
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, py: 2 }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="format">Export Format</Label>
            <Select
              value={exportFormat}
              onValueChange={(value: "excel" | "csv") =>
                onExportFormatChange(value)
              }
            >
              <SelectTrigger id="format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="excel">Excel (.xlsx)</SelectItem>
                <SelectItem value="csv">CSV (.csv)</SelectItem>
              </SelectContent>
            </Select>
          </Box>
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: { md: "repeat(2, 1fr)" },
            }}
          >
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Label htmlFor="start-date">Start Date (Optional)</Label>
              <Input
                id="start-date"
                type="date"
                value={dateRange.start}
                onChange={(e) =>
                  onDateRangeChange({ ...dateRange, start: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Label htmlFor="end-date">End Date (Optional)</Label>
              <Input
                id="end-date"
                type="date"
                value={dateRange.end}
                onChange={(e) =>
                  onDateRangeChange({ ...dateRange, end: e.target.value })
                }
              />
            </Box>
          </Box>
          {(isLoadingInvoices || isLoadingPayments) && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                py: 2,
              }}
            >
              <LoadingSpinner />
              <Box
                component="span"
                sx={{ ml: 1, fontSize: "0.875rem", color: "text.secondary" }}
              >
                Loading data...
              </Box>
            </Box>
          )}
          {Boolean(invoicesError) && (
            <Box role="alert" sx={{ borderRadius: 1, bgcolor: "error.light", p: 1.5 }}>
              <Box component="p" sx={{ fontSize: "0.875rem", mb: 1 }}>
                Invoice data is unavailable. Export is blocked to prevent an incomplete report.
              </Box>
              <Button variant="outline" size="sm" onClick={onRetryInvoices}>
                Retry invoice data
              </Button>
            </Box>
          )}
          {Boolean(paymentsError) && (
            <Box role="alert" sx={{ borderRadius: 1, bgcolor: "error.light", p: 1.5 }}>
              <Box component="p" sx={{ fontSize: "0.875rem", mb: 1 }}>
                Payment data is unavailable. Export is blocked to prevent an incomplete report.
              </Box>
              <Button variant="outline" size="sm" onClick={onRetryPayments}>
                Retry payment data
              </Button>
            </Box>
          )}
          {!isLoadingInvoices &&
            !isLoadingPayments &&
            !invoicesError &&
            invoiceCount !== undefined && (
            <Box
              sx={{
                borderRadius: 1,
                bgcolor: "action.hover",
                p: 1.5,
                fontSize: "0.875rem",
              }}
            >
              <p>
                <strong>{invoiceCount}</strong> invoice
                {invoiceCount !== 1 ? "s" : ""} found
                {dateRange.start || dateRange.end
                  ? " for selected date range"
                  : ""}
              </p>
            </Box>
          )}
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onExport}
            disabled={
              isExporting ||
              isLoadingInvoices ||
              isLoadingPayments ||
              Boolean(invoicesError) ||
              Boolean(paymentsError) ||
              !invoiceCount ||
              invoiceCount === 0
            }
          >
            {isExporting ? (
              <>
                <LoadingSpinner sx={{ mr: 1, height: 16, width: 16 }} />
                Exporting...
              </>
            ) : (
              <>
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
