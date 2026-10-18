import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Box } from "@mui/material";
import { format } from "date-fns";
import { EventFormData } from "./calendarEventTypes";

interface EventDatePickersProps {
  formData: EventFormData;
  onFormDataChange: (data: EventFormData) => void;
}

export function EventDatePickers({
  formData,
  onFormDataChange,
}: EventDatePickersProps) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { sm: 2 } }}>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.25 } }}>
        <Label sx={{ fontSize: { sm: '0.875rem' } }}>Start Date</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', fontWeight: 'normal', minHeight: { xs: 44, sm: 40 }, fontSize: { xs: '1rem', sm: '0.875rem' }, color: !formData.start_date ? 'text.secondary' : 'inherit' }}
            >
              <CalendarTodayIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              {formData.start_date
                ? format(formData.start_date, "PPP")
                : "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent sx={{ width: 'auto', p: 0 }}>
            <Calendar
              mode="single"
              selected={formData.start_date ?? undefined}
              onSelect={(date) =>
                date && onFormDataChange({ ...formData, start_date: date })
              }
            />
          </PopoverContent>
        </Popover>
      </Box>

      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.25 } }}>
        <Label sx={{ fontSize: { sm: '0.875rem' } }}>End Date</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', fontWeight: 'normal', minHeight: { xs: 44, sm: 40 }, fontSize: { xs: '1rem', sm: '0.875rem' }, color: !formData.end_date ? 'text.secondary' : 'inherit' }}
            >
              <CalendarTodayIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              {formData.end_date
                ? format(formData.end_date, "PPP")
                : "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent sx={{ width: 'auto', p: 0 }}>
            <Calendar
              mode="single"
              selected={formData.end_date ?? undefined}
              onSelect={(date) =>
                date && onFormDataChange({ ...formData, end_date: date })
              }
            />
          </PopoverContent>
        </Popover>
      </Box>
    </Box>
  );
}
