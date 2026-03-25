import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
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
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { exportPayments } from "@/lib/exportUtils";
import { toast } from "sonner";
import { z } from "zod";
import { Checkbox } from "@/components/ui/checkbox";
import type { PaymentMethod, PaymentStatus } from "@/types/supabase-helpers";
import { Box } from "@mui/material";

const exportSchema = z.object({
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  classId: z.string().optional(),
  status: z.string().optional(),
  method: z.string().optional(),
}).refine((data) => {
  if (data.startDate && data.endDate) {
    return data.startDate <= data.endDate;
  }
  return true;
}, {
  message: "Start date must be before or equal to end date",
  path: ["endDate"],
});

interface PaymentExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PaymentExportDialog({ open, onOpenChange }: PaymentExportDialogProps) {
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedMethod, setSelectedMethod] = useState<string>("all");
  const [includeStudentDetails, setIncludeStudentDetails] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Fetch classes for filter
  const { data: classes } = useQuery({
    queryKey: ["classes-for-filter"],
    queryFn: async () => {
      const response = await backendApi.get('/class-sections');
      return response.data || [];
    },
  });

  const handleExport = async () => {
    setValidationError(null);
    setIsExporting(true);

    try {
      // Validate inputs
      const validated = exportSchema.parse({
        startDate,
        endDate,
        classId: selectedClass !== "all" ? selectedClass : undefined,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
        method: selectedMethod !== "all" ? selectedMethod : undefined,
      });

      // Fetch payments via API
      const params = new URLSearchParams();
      if (validated.startDate) params.append('start_date', validated.startDate.toISOString());
      if (validated.endDate) {
        const endOfDay = new Date(validated.endDate);
        endOfDay.setHours(23, 59, 59, 999);
        params.append('end_date', endOfDay.toISOString());
      }
      if (validated.status) params.append('status', validated.status);
      if (validated.method) params.append('method', validated.method);
      
      const paymentsResponse = await backendApi.get(`/payments?${params.toString()}`);
      const payments = paymentsResponse.data;

      if (!payments || payments.length === 0) {
        toast.error("No payments found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Filter by class if selected (requires checking through invoice relationship)
      let filteredPayments = payments;
      if (validated.classId) {
        const enrollmentsResponse = await backendApi.get('/student-enrollments', {
          params: { class_section_id: validated.classId }
        });
        const enrollments = enrollmentsResponse.data || [];

        const studentIds = new Set((enrollments).map((e: { student_id: string }) => e.student_id));

        // Get invoices for these students
        const invoicesResponse = await backendApi.get('/invoices');
        const relatedInvoices = (invoicesResponse.data || []).filter(
          (inv: { student_id?: string }) => inv.student_id && studentIds.has(inv.student_id)
        );

        const invoiceIds = new Set((relatedInvoices).map((inv: { id: string }) => inv.id));
        filteredPayments = payments.filter((p: { invoice_id?: string }) => p.invoice_id && invoiceIds.has(p.invoice_id));
      }

      if (filteredPayments.length === 0) {
        toast.error("No payments found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Export with or without student details based on checkbox
      const exportData = includeStudentDetails
        ? filteredPayments
        : filteredPayments.map(p => ({
            ...p,
            invoices: p.invoices ? {
              ...p.invoices,
              students: undefined
            } : null
          }));

      exportPayments(exportData);
      toast.success(`Exported ${filteredPayments.length} payment(s)`);
      onOpenChange(false);

      // Reset filters
      setStartDate(undefined);
      setEndDate(undefined);
      setSelectedClass("all");
      setSelectedStatus("all");
      setSelectedMethod("all");
    } catch (error) {
      if (error instanceof z.ZodError) {
        setValidationError(error.errors[0].message);
        toast.error(error.errors[0].message);
      } else {
        toast.error("Failed to export payments");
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
                      <CalendarIcon sx={{ mr: 1, height: 16, width: 16 }} />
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
                      <CalendarIcon sx={{ mr: 1, height: 16, width: 16 }} />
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

          {/* Class/Grade Filter */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Class/Grade</Label>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger>
                <SelectValue placeholder="All classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
              <label
                htmlFor="include-student-details"
                sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}
              >
                Include student details (name, admission number, contact)
              </label>
            </Box>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={isExporting}>
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            {isExporting ? "Exporting..." : "Export"}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
