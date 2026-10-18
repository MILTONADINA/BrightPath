import { useAuth } from "@/contexts/AuthContext";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { Box } from "@mui/material";
import { dbDateToLocalDate, formatDbDate } from "@/lib/db-calendar-date";
import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";

interface EventCalendarProps {
  selectedDate: Date | undefined;
  onSelectDate: (date: Date | undefined) => void;
}

export default function EventCalendar({ selectedDate, onSelectDate }: EventCalendarProps) {
  useAuth();
  const [visibleMonth, setVisibleMonth] = useState(selectedDate ?? new Date());
  const monthStart = format(startOfMonth(visibleMonth), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(visibleMonth), "yyyy-MM-dd");
  const { data: events, error: monthError, refetch: refetchMonth } =
    useCalendarEvents(monthStart, monthEnd);

  const dateStr = selectedDate ? format(selectedDate, "yyyy-MM-dd") : undefined;
  const { data: dayEvents, error: dayError, refetch: refetchDay } = useCalendarEvents(
    dateStr,
    dateStr
  );

  const eventDates = events?.flatMap((event) => {
    const date = dbDateToLocalDate(event.start_date);
    return date ? [date] : [];
  }) || [];

  const readError = monthError ?? dayError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Calendar events unavailable"
        retry={() => void Promise.all([refetchMonth(), refetchDay()])}
      />
    );
  }

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: { md: 2 } }}>
      <div>
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={onSelectDate}
          month={visibleMonth}
          onMonthChange={setVisibleMonth}
          sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', pointerEvents: 'auto', fontSize: { xs: '1rem', sm: '0.875rem' } }}
          modifiers={{
            event: eventDates,
          }}
          modifiersStyles={{
            event: {
              fontWeight: "bold",
              textDecoration: "underline",
            },
          }}
        />
      </div>

      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
        <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1rem' } }}>
          {selectedDate ? format(selectedDate, "MMMM d, yyyy") : "Select a date"}
        </Box>

        {dayEvents && dayEvents.length > 0 ? (
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
            {dayEvents.map((event) => (
              <Box
                key={event.id}
                sx={{ p: { sm: 1.5 }, borderRadius: 2, border: 1, borderColor: 'divider', display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 }, borderLeftWidth: "4px", borderLeftColor: event.color || "primary.main" }}
              >
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                  <Box component="h4" sx={{ fontWeight: 500, fontSize: { sm: '0.875rem' } }}>{event.title}</Box>
                  <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>{event.event_type}</Badge>
                </Box>
                {event.description && (
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>{event.description}</Box>
                )}
                <Box sx={{ fontSize: { xs: '0.75rem', sm: '0.625rem' }, color: 'text.secondary' }}>
                  {formatDbDate(event.start_date, "MMM d")} - {formatDbDate(event.end_date, "MMM d")}
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Box component="p" sx={{ color: 'text.secondary', fontSize: { sm: '0.75rem' } }}>No events for this date</Box>
        )}
      </Box>
    </Box>
  );
}
