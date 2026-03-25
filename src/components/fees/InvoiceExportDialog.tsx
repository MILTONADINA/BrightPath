import { useState } from "react";
import Box from "@mui/material/Box";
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
      const response = await backendApi.get('/class-sections');
      return response.data || [];
    },
  });

  // Fetch terms for filter
  const { data: terms } = useQuery({
    queryKey: ["terms-for-filter"],
    queryFn: async () => {
      const response = await backendApi.get('/terms');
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
        termId: selectedTerm !== "all" ? selectedTerm : undefined,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
      });

      // Fetch invoices via API
      const params = new URLSearchParams();
      if (validated.startDate) params.append('start_date', validated.startDate.toISOString());
      if (validated.endDate) {
        const endOfDay = new Date(validated.endDate);
        endOfDay.setHours(23, 59, 59, 999);
        params.append('end_date', endOfDay.toISOString());
      }
      if (validated.status) params.append('status', validated.status);
      if (validated.termId) params.append('term_id', validated.termId);
      
      const invoicesResponse = await backendApi.get(`/invoices?${params.toString()}`);
      const invoices = invoicesResponse.data;

      if (!invoices || invoices.length === 0) {
        toast.error("No invoices found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Filter by class if selected
      let filteredInvoices = invoices;
      if (validated.classId) {
        const enrollmentsResponse = await backendApi.get('/student-enrollments', {
          params: { class_section_id: validated.classId }
        });
        const enrollments = enrollmentsResponse.data || [];

        const studentIds = new Set((enrollments).map((e: { student_id: string }) => e.student_id));
        filteredInvoices = invoices.filter((inv: { student_id?: string }) => inv.student_id && studentIds.has(inv.student_id));
      }

      if (filteredInvoices.length === 0) {
        toast.error("No invoices found with the selected filters");
        setIsExporting(false);
        return;
      }

      // Format data based on options
      const exportData = filteredInvoices.map(inv => {
        const baseData: unknown = { ...inv };

        if (!includeGuardianDetails && baseData.students) {
          baseData.students = {
            ...baseData.students,
            guardian_name: null,
            guardian_phone: null,
          };
        }

        if (!includeItems) {
          baseData.invoice_items = [];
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
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Export Invoices</DialogTitle>
          <DialogDescription>
            Select filters to customize your invoice export. Leave filters as "All" to export everything.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
          {/* Date Range */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Date Range</Label>
              <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'text.secondary'  }}>Filter invoices by creation date</Box>
            </Box>
            <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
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
              <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'error.main'  }}>{validationError}</Box>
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

          {/* Term Filter */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          {/* Invoice Status Filter */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          {/* Additional Options */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1, borderTop: 1, borderColor: 'divider' }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Export Options</Label>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Checkbox
                  id="include-guardian-details"
                  checked={includeGuardianDetails}
                  onCheckedChange={(checked) => setIncludeGuardianDetails(checked as boolean)}
                />
                <label
                  htmlFor="include-guardian-details"
                  sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}
                >
                  Include guardian contact details
                </label>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Checkbox
                  id="include-items"
                  checked={includeItems}
                  onCheckedChange={(checked) => setIncludeItems(checked as boolean)}
                />
                <label
                  htmlFor="include-items"
                  sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}
                >
                  Include invoice line items breakdown
                </label>
              </Box>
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
