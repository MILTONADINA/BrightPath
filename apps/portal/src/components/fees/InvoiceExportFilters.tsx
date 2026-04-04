import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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

interface InvoiceExportFiltersProps {
  startDate: Date | undefined;
  setStartDate: (date: Date | undefined) => void;
  endDate: Date | undefined;
  setEndDate: (date: Date | undefined) => void;
  selectedClass: string;
  setSelectedClass: (value: string) => void;
  selectedTerm: string;
  setSelectedTerm: (value: string) => void;
  selectedStatus: string;
  setSelectedStatus: (value: string) => void;
  includeGuardianDetails: boolean;
  setIncludeGuardianDetails: (value: boolean) => void;
  includeItems: boolean;
  setIncludeItems: (value: boolean) => void;
  classes: Array<{ id: string; name: string }> | undefined;
  terms: Array<{ id: string; name: string }> | undefined;
  validationError: string | null;
}

export function InvoiceExportFilters({
  startDate, setStartDate,
  endDate, setEndDate,
  selectedClass, setSelectedClass,
  selectedTerm, setSelectedTerm,
  selectedStatus, setSelectedStatus,
  includeGuardianDetails, setIncludeGuardianDetails,
  includeItems, setIncludeItems,
  classes, terms,
  validationError,
}: InvoiceExportFiltersProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
      {/* Date Range */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box>
          <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Date Range</Label>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Filter invoices by creation date</Box>
        </Box>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Start Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  {startDate ? format(startDate, "PPP") : "Select date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
                <Calendar mode="single" selected={startDate} onSelect={setStartDate} initialFocus />
              </PopoverContent>
            </Popover>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>End Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  {endDate ? format(endDate, "PPP") : "Select date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
                <Calendar mode="single" selected={endDate} onSelect={setEndDate} disabled={(date) => startDate ? date < startDate : false} initialFocus />
              </PopoverContent>
            </Popover>
          </Box>
        </Box>
        {validationError && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{validationError}</Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Class/Grade</Label>
        <Select value={selectedClass} onValueChange={setSelectedClass}>
          <SelectTrigger><SelectValue placeholder="All classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes?.map((cls) => (<SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>))}
          </SelectContent>
        </Select>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Term</Label>
        <Select value={selectedTerm} onValueChange={setSelectedTerm}>
          <SelectTrigger><SelectValue placeholder="All terms" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Terms</SelectItem>
            {terms?.map((term) => (<SelectItem key={term.id} value={term.id}>{term.name}</SelectItem>))}
          </SelectContent>
        </Select>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Invoice Status</Label>
        <Select value={selectedStatus} onValueChange={setSelectedStatus}>
          <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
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

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1, borderTop: 1, borderColor: 'divider' }}>
        <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Export Options</Label>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Checkbox id="include-guardian-details" checked={includeGuardianDetails} onCheckedChange={(checked) => setIncludeGuardianDetails(checked as boolean)} />
            <label htmlFor="include-guardian-details" style={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}>Include guardian contact details</label>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Checkbox id="include-items" checked={includeItems} onCheckedChange={(checked) => setIncludeItems(checked as boolean)} />
            <label htmlFor="include-items" style={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}>Include invoice line items breakdown</label>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
