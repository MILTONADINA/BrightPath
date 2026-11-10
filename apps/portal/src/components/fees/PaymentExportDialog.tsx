import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { exportPayments } from "@/lib/exportUtils";
import { toast } from "sonner";
import { z } from "zod";
import axios from "axios";
import { Checkbox } from "@/components/ui/checkbox";
import { Box } from "@mui/material";
import { exportSchema } from "./paymentExportSchema";
import { fetchPaymentsForExport } from "@/lib/api/financial";

interface PaymentExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PaymentExportDialog({ open, onOpenChange }: PaymentExportDialogProps) {
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedMethod, setSelectedMethod] = useState<string>("all");
  const [includeStudentDetails, setIncludeStudentDetails] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleExport = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    setValidationError(null);
    setIsExporting(true);

    try {
      // Validate inputs
      const validated = exportSchema.parse({
        startDate,
        endDate,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
        method: selectedMethod !== "all" ? selectedMethod : undefined,
      });

      const payments = await fetchPaymentsForExport({
        // payment_date is a tenant-owned calendar day, not a browser instant.
        // Serialize the selected local labels directly so UTC offsets cannot
        // move the requested reporting window to an adjacent day.
        fromDate: validated.startDate
          ? format(validated.startDate, "yyyy-MM-dd")
          : undefined,
        toDate: validated.endDate
          ? format(validated.endDate, "yyyy-MM-dd")
          : undefined,
        status: validated.status,
        method: validated.method,
      });

      if (!payments || payments.length === 0) {
        toast.error("No payments found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Export with or without student details based on checkbox
      const exportData = includeStudentDetails
        ? payments
        : payments.map(p => ({
            ...p,
            students: undefined,
          }));

      await exportPayments(exportData);
      toast.success(`Exported ${payments.length} payment(s)`);
      onOpenChange(false);

      // Reset filters
      setStartDate(undefined);
      setEndDate(undefined);
      setSelectedStatus("all");
      setSelectedMethod("all");
    } catch (error) {
      if (error instanceof z.ZodError) {
        const message = error.issues[0]?.message ?? "Invalid export request";
        setValidationError(message);
        toast.error(message);
      } else {
        const message =
          (axios.isAxiosError(error) &&
            (error.response?.data as { message?: string } | undefined)
              ?.message) ||
          (error instanceof Error ? error.message : "Failed to export payments");
        toast.error(message);
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Export Payments</DialogTitle>
          <DialogDescription>
            Select filters to customize your payment export. Leave filters as "All" to export everything.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
          {/* Date Range */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Date Range</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Filter payments by date</Box>
            </div>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                    >
                      <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      {startDate ? format(startDate, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
                    <Calendar
                      mode="single"
                      selected={startDate}
                      onSelect={setStartDate}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>End Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                    >
                      <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      {endDate ? format(endDate, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
                    <Calendar
                      mode="single"
                      selected={endDate}
                      onSelect={setEndDate}
                      disabled={(date) => startDate ? date < startDate : false}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </Box>
            </Box>
            {validationError && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{validationError}</Box>
            )}
          </Box>

          {/* Payment Status Filter */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Payment Status</Label>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {/* Payment Method Filter */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Payment Method</Label>
            <Select value={selectedMethod} onValueChange={setSelectedMethod}>
              <SelectTrigger>
                <SelectValue placeholder="All methods" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Methods</SelectItem>
                <SelectItem value="mpesa">M-Pesa</SelectItem>
                <SelectItem value="mtn_momo">MTN MoMo</SelectItem>
                <SelectItem value="airtel_money">Airtel Money</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {/* Additional Options */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1, borderTop: 1, borderColor: 'divider' }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Export Options</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <Checkbox
                id="include-student-details"
                checked={includeStudentDetails}
                onCheckedChange={(checked) => setIncludeStudentDetails(checked as boolean)}
              />
              <Label
                htmlFor="include-student-details"
                sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}
              >
                Include student name and admission number
              </Label>
            </Box>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => { void handleExport(); }} disabled={isExporting}>
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            {isExporting ? "Exporting..." : "Export"}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
