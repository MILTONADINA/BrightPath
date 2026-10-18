import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { onActivate } from "@/lib/a11y/activate";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarEvent } from "@/hooks/useCalendarEvents";
import { format } from "date-fns";
import { Box } from "@mui/material";
import { dbDateToLocalDate, formatDbDate } from "@/lib/db-calendar-date";

interface CalendarMonthEventsProps {
  events: CalendarEvent[];
  selectedMonth: Date;
  isLoading: boolean;
  onSelectDate: (date: Date) => void;
  getEventTypeColor: (type: string) => string;
}

export function CalendarMonthEvents({
  events,
  selectedMonth,
  isLoading,
  onSelectDate,
  getEventTypeColor,
}: CalendarMonthEventsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: { sm: '1.25rem' } }}>All Events This Month</CardTitle>
        <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>
          {events.length} event{events.length !== 1 ? "s" : ""} in {format(selectedMonth, "MMMM yyyy")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: { sm: 4 }, color: 'text.secondary' }}>Loading...</Box>
        ) : events.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: { sm: 4 }, color: 'text.secondary' }}>
            <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, mx: 'auto', mb: { sm: 1 }, opacity: 0.5 }} />
            <p>No events this month</p>
          </Box>
        ) : (
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
            {events.map((event) => (
              <Box
                key={event.id}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: { sm: 1.5 }, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'color 150ms, background-color 150ms', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                onClick={() => {
                  const date = dbDateToLocalDate(event.start_date);
                  if (date) onSelectDate(date);
                }} role="button" tabIndex={0} onKeyDown={onActivate(() => {
                  const date = dbDateToLocalDate(event.start_date);
                  if (date) onSelectDate(date);
                })}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1.5 } }}>
                  <Box sx={{ width: { xs: 16, sm: 12 }, height: { xs: 16, sm: 12 }, borderRadius: '50%', bgcolor: getEventTypeColor(event.event_type) }} />
                  <div>
                    <Box sx={{ fontWeight: 500, fontSize: { sm: '1rem' } }}>{event.title}</Box>
                    <Box sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                      {formatDbDate(event.start_date, "MMM d")}
                      {event.start_date !== event.end_date &&
                        ` - ${formatDbDate(event.end_date, "MMM d")}`}
                    </Box>
                  </div>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Badge variant="outline" sx={{ fontSize: { sm: '0.75rem' } }}>
                    {event.event_type}
                  </Badge>
                  {event.is_public_holiday && (
                    <Badge variant="destructive" sx={{ fontSize: { sm: '0.75rem' } }}>
                      Holiday
                    </Badge>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
