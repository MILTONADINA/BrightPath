import { format } from "date-fns";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DateRange } from "react-day-picker";
import { Box } from "@mui/material";

interface DatePickerProps {
  date?: Date;
  onDateChange?: (date: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  fromDate?: Date;
  toDate?: Date;
}

export function DatePicker({
  date,
  onDateChange,
  placeholder = "Pick a date",
  disabled = false,
  className,
  fromDate,
  toDate,
}: DatePickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={className}
          sx={{
            width: "100%",
            justifyContent: "flex-start",
            textAlign: "left",
            fontWeight: 400,
            height: { xs: 56, sm: 40 },
            minHeight: { xs: 56, sm: 40 },
            fontSize: { xs: "1rem", sm: "0.875rem" },
            ...(!date && { color: "text.secondary" }),
          }}
        >
          <CalendarTodayIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
          {date ? format(date, "PPP") : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent sx={{ width: "auto", p: 0, zIndex: 50 }} align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={onDateChange}
          initialFocus
          disabled={(date) => {
            if (fromDate && date < fromDate) return true;
            if (toDate && date > toDate) return true;
            return false;
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

interface DateRangePickerProps {
  dateRange?: DateRange;
  onDateRangeChange?: (range: DateRange | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function DateRangePicker({
  dateRange,
  onDateRangeChange,
  placeholder = "Pick a date range",
  disabled = false,
  className,
}: DateRangePickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={className}
          sx={{
            width: "100%",
            justifyContent: "flex-start",
            textAlign: "left",
            fontWeight: 400,
            height: { xs: 56, sm: 40 },
            minHeight: { xs: 56, sm: 40 },
            fontSize: { xs: "1rem", sm: "0.875rem" },
            ...(!dateRange?.from && { color: "text.secondary" }),
          }}
        >
          <CalendarTodayIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
          {dateRange?.from ? (
            dateRange.to ? (
              <>
                {format(dateRange.from, "LLL dd, y")} -{" "}
                {format(dateRange.to, "LLL dd, y")}
              </>
            ) : (
              format(dateRange.from, "LLL dd, y")
            )
          ) : (
            <span>{placeholder}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent sx={{ width: "auto", p: 0, zIndex: 50 }} align="start">
        <Calendar
          mode="range"
          selected={dateRange}
          onSelect={onDateRangeChange}
          initialFocus
          numberOfMonths={2}
        />
      </PopoverContent>
    </Popover>
  );
}
