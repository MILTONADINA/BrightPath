import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Box } from "@mui/material";

interface PaymentExportDateRangeProps {
  startDate: Date | undefined;
  endDate: Date | undefined;
  onStartDateChange: (date: Date | undefined) => void;
  onEndDateChange: (date: Date | undefined) => void;
  validationError: string | null;
}

export function PaymentExportDateRange({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  validationError,
}: PaymentExportDateRangeProps) {
  return (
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
              <Button variant="outline">
                <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                {startDate ? format(startDate, "PPP") : "Select date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
              <Calendar
                mode="single"
                selected={startDate}
                onSelect={onStartDateChange}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>End Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                {endDate ? format(endDate, "PPP") : "Select date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
              <Calendar
                mode="single"
                selected={endDate}
                onSelect={onEndDateChange}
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
  );
}
