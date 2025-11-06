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
import { exportInvoices } from "@/lib/exportUtils";
import { toast } from "sonner";
import { z } from "zod";
import { Checkbox } from "@/components/ui/checkbox";

const exportSchema = z.object({
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  classId: z.string().optional(),
  termId: z.string().optional(),
  status: z.string().optional(),
}).refine((data) => {
  if (data.startDate && data.endDate) {
    return data.startDate <= data.endDate;
  }
  return true;
}, {
  message: "Start date must be before or equal to end date",
  path: ["endDate"],
});

interface InvoiceExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InvoiceExportDialog({ open, onOpenChange }: InvoiceExportDialogProps) {
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [selectedTerm, setSelectedTerm] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [includeGuardianDetails, setIncludeGuardianDetails] = useState(true);
  const [includeItems, setIncludeItems] = useState(false);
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

  // Fetch terms for filter
  const { data: terms } = useQuery({
    queryKey: ["terms-for-filter"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("terms")
        .select("id, name")
        .order("created_at", { ascending: false });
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
        termId: selectedTerm !== "all" ? selectedTerm : undefined,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
      });

      // Build query
      let query = supabase.from("invoices").select(`
        *,
        students!inner(
          id,
          admission_number,
          profiles!inner(full_name, email, phone, school_id),
          guardian_name,
          guardian_phone
        ),
        terms(name, is_current),
        invoice_items(description, amount)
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
        query = query.eq("status", validated.status as unknown);
      }
      if (validated.termId) {
        query = query.eq("term_id", validated.termId);
      }

      query = query.order("created_at", { ascending: false });

      const { data: invoices, error } = await query;

      if (error) throw error;

      if (!invoices || invoices.length === 0) {
        toast.error("No invoices found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Filter by class if selected
      let filteredInvoices = invoices;
      if (validated.classId) {
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("student_id")
          .eq("class_section_id", validated.classId);
        
        const studentIds = new Set((enrollments || []).map(e => e.student_id));
        filteredInvoices = invoices.filter(inv => inv.student_id && studentIds.has(inv.student_id));
      }

      if (filteredInvoices.length === 0) {
        toast.error("No invoices found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Format data based on options
      const exportData = filteredInvoices.map(inv => {
        const baseData = { ...inv };
        
        if (!includeGuardianDetails && baseData.students) {
          baseData.students = {
            ...baseData.students,
            guardian_name: undefined,
            guardian_phone: undefined,
          };
        }
        
        if (!includeItems) {
          baseData.invoice_items = undefined;
        }
        
        return baseData;
      });

      exportInvoices(exportData);
      toast.success(`Exported ${filteredInvoices.length} invoice(s)`);
      onOpenChange(false);
      
      // Reset filters
      setStartDate(undefined);
      setEndDate(undefined);
      setSelectedClass("all");
      setSelectedTerm("all");
      setSelectedStatus("all");
    } catch (error) {
      if (error instanceof z.ZodError) {
        setValidationError(error.errors[0].message);
        toast.error(error.errors[0].message);
      } else {
        toast.error("Failed to export invoices");
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Export Invoices</DialogTitle>
          <DialogDescription>
            Select filters to customize your invoice export. Leave filters as "All" to export everything.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Date Range */}
          <div className="space-y-4">
            <div>
              <Label className="text-base font-semibold">Date Range</Label>
              <p className="text-sm text-muted-foreground">Filter invoices by creation date</p>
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

          {/* Term Filter */}
          <div className="space-y-2">
            <Label>Term</Label>
            <Select value={selectedTerm} onValueChange={setSelectedTerm}>
              <SelectTrigger>
                <SelectValue placeholder="All terms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Invoice Status Filter */}
          <div className="space-y-2">
            <Label>Invoice Status</Label>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Additional Options */}
          <div className="space-y-3 pt-2 border-t">
            <Label className="text-base font-semibold">Export Options</Label>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="include-guardian-details"
                  checked={includeGuardianDetails}
                  onCheckedChange={(checked) => setIncludeGuardianDetails(checked as boolean)}
                />
                <label
                  htmlFor="include-guardian-details"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Include guardian contact details
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="include-items"
                  checked={includeItems}
                  onCheckedChange={(checked) => setIncludeItems(checked as boolean)}
                />
                <label
                  htmlFor="include-items"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Include invoice line items breakdown
                </label>
              </div>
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
