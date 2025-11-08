import { useState } from "react";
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
import { CalendarIcon, Download } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { exportPayments } from "@/lib/exportUtils";
import { toast } from "sonner";
import { z } from "zod";
import { Checkbox } from "@/components/ui/checkbox";
import type { PaymentMethod, PaymentStatus } from "@/types/supabase-helpers";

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
      const { data, error } = await supabase
        .from("class_sections")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return data;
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

      // Build query
      let query = supabase.from("payments").select(`
        *,
        invoices(
          invoice_number,
          students(
            id,
            admission_number,
            profiles(full_name, email, phone)
          ),
          terms(name)
        )
      `);

      // Apply filters
      if (validated.startDate) {
        query = query.gte("created_at", validated.startDate.toISOString());
      }
      if (validated.endDate) {
        const endOfDay = new Date(validated.endDate);
        endOfDay.setHours(23, 59, 59, 999);
        query = query.lte("created_at", endOfDay.toISOString());
      }
      if (validated.status) {
        query = query.eq("status", validated.status as PaymentStatus);
      }
      if (validated.method) {
        query = query.eq("method", validated.method as PaymentMethod);
      }

      query = query.order("created_at", { ascending: false });

      const { data: payments, error } = await query;

      if (error) throw error;

      if (!payments || payments.length === 0) {
        toast.error("No payments found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Filter by class if selected (requires checking through invoice relationship)
      let filteredPayments = payments;
      if (validated.classId) {
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("student_id")
          .eq("class_section_id", validated.classId);

        const studentIds = new Set((enrollments || []).map(e => e.student_id));

        const { data: relatedInvoices } = await supabase
          .from("invoices")
          .select("id")
          .in("student_id", Array.from(studentIds));

        const invoiceIds = new Set((relatedInvoices || []).map(inv => inv.id));
        filteredPayments = payments.filter(p => p.invoice_id && invoiceIds.has(p.invoice_id));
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Export Payments</DialogTitle>
          <DialogDescription>
            Select filters to customize your payment export. Leave filters as "All" to export everything.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Date Range */}
          <div className="space-y-4">
            <div>
              <Label className="text-base font-semibold">Date Range</Label>
              <p className="text-sm text-muted-foreground">Filter payments by date</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !startDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {startDate ? format(startDate, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={startDate}
                      onSelect={setStartDate}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !endDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {endDate ? format(endDate, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={endDate}
                      onSelect={setEndDate}
                      disabled={(date) => startDate ? date < startDate : false}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            {validationError && (
              <p className="text-sm text-destructive">{validationError}</p>
            )}
          </div>

          {/* Class/Grade Filter */}
          <div className="space-y-2">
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
          </div>

          {/* Payment Status Filter */}
          <div className="space-y-2">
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
          </div>

          {/* Payment Method Filter */}
          <div className="space-y-2">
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
          </div>

          {/* Additional Options */}
          <div className="space-y-3 pt-2 border-t">
            <Label className="text-base font-semibold">Export Options</Label>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="include-student-details"
                checked={includeStudentDetails}
                onCheckedChange={(checked) => setIncludeStudentDetails(checked as boolean)}
              />
              <label
                htmlFor="include-student-details"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Include student details (name, admission number, contact)
              </label>
            </div>
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={isExporting}>
            <Download className="mr-2 h-4 w-4" />
            {isExporting ? "Exporting..." : "Export"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
