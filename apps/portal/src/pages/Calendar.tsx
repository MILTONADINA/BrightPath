import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import PublicIcon from "@mui/icons-material/Public";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { CalendarEventDialog } from "@/components/calendar/CalendarEventDialog";
import { useCalendarEvents, useCalendarSettings, useDeleteCalendarEvent, CalendarEvent } from "@/hooks/useCalendarEvents";
import { useAuth } from "@/contexts/AuthContext";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { CalendarMonthEvents } from "./CalendarMonthEvents";
import { Box } from "@mui/material";
import {
  dbDateLabel,
  dbDateToLocalDate,
  formatDbDate,
  localDateLabel,
} from "@/lib/db-calendar-date";

const Calendar = () => {
  const { hasRole } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | undefined>();
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const monthStart = format(startOfMonth(selectedMonth), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(selectedMonth), "yyyy-MM-dd");
  
  const { data: events = [], isLoading, error: eventsError, refetch: refetchEvents } = useCalendarEvents(monthStart, monthEnd);
  const { data: calendarSettings, error: settingsError, refetch: refetchSettings } = useCalendarSettings();
  const deleteMutation = useDeleteCalendarEvent();

  const canManage = hasRole('admin') || hasRole('principal');

  // INV-TRUTH-001: both reads feed visible facts. The old event guard required
  // no tenant even though that disables the query, and settings failures became
  // invented Saturday/Sunday weekends. Error must win over empty/default UI.
  const readError = eventsError ?? settingsError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load calendar"
        message="Calendar events and settings could not be verified. Please try again."
        retry={() => { void refetchEvents(); void refetchSettings(); }}
      />
    );
  }

  // Get events for selected date
  const selectedDateEvents = selectedDate
    ? events.filter((event) => {
        const selectedDay = localDateLabel(selectedDate);
        const eventStart = dbDateLabel(event.start_date);
        const eventEnd = dbDateLabel(event.end_date);
        return selectedDay !== null && eventStart !== null && eventEnd !== null &&
          selectedDay >= eventStart && selectedDay <= eventEnd;
      })
    : [];

  // Check if date is weekend based on country settings
  const isWeekendDay = (date: Date) => {
    const weekendDays = calendarSettings?.weekend_days || [0, 6]; // Default: Sunday(0), Saturday(6)
    return weekendDays.includes(date.getDay());
  };

  // Get event type color (returns a theme palette token for use via sx bgcolor)
  const getEventTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      holiday: "error.main",
      exam: "warning.main",
      term_start: "success.main",
      term_end: "info.main",
      meeting: "secondary.main",
      sports: "info.main",
      cultural: "secondary.main",
      custom: "grey.500",
    };
    return colors[type] || "grey.500";
  };

  const handleCreateEvent = () => {
    setEditingEvent(undefined);
    setEventDialogOpen(true);
  };

  const handleEditEvent = (event: CalendarEvent) => {
    setEditingEvent(event);
    setEventDialogOpen(true);
  };

  const handleDelete = () => {
    if (deleteConfirm) {
      deleteMutation.mutate(deleteConfirm);
      setDeleteConfirm(null);
    }
  };

  return (
    <>
      <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: { md: 1.5 }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: { md: 1 } }}>
              <CalendarTodayIcon sx={{ height: { md: 32 }, width: { md: 32 } }} />
              School Calendar
            </Box>
            <Box component="p" sx={{ fontSize: { md: '1rem' }, color: 'text.secondary', mt: { md: 0.5 } }}>
              View holidays, exams, events, and important dates
            </Box>
          </div>
          {canManage && (
            <Button 
              onClick={handleCreateEvent}
               sx={{ width: { sm: 'auto' }, fontSize: { md: '0.875rem' }, minHeight: { md: '40px' } }}
            >
              <AddIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
              Add Event
            </Button>
          )}
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, gap: { md: 3 } }}>
          {/* Calendar View */}
          <Card sx={{ gridColumn: { lg: 'span 2' } }}>
            <CardHeader sx={{ p: { md: 3 } }}>
              <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>Calendar</CardTitle>
              <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>
                Select a date to view events. {calendarSettings?.weekend_days && calendarSettings.weekend_days.length > 0 && (
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.5 }, mt: { sm: 0.5 } }}>
                    <PublicIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} />
                    Weekends: {calendarSettings.weekend_days.map(d => 
                      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]
                    ).join(", ")}
                  </Box>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CalendarUI
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                month={selectedMonth}
                onMonthChange={setSelectedMonth}
                modifiers={{
                  hasEvent: events.flatMap((event) => {
                    const date = dbDateToLocalDate(event.start_date);
                    return date ? [date] : [];
                  }),
                  weekend: (date) => isWeekendDay(date),
                  holiday: events
                    .filter((e) => e.is_public_holiday)
                    .flatMap((event) => {
                      const date = dbDateToLocalDate(event.start_date);
                      return date ? [date] : [];
                    }),
                }}
                modifiersClassNames={{
                  hasEvent: "bg-primary/10 font-semibold",
                  weekend: "text-muted-foreground",
                  holiday: "bg-red-50 text-red-700 font-bold",
                }}
                sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}
              />
            </CardContent>
          </Card>

          {/* Events List */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>
                {selectedDate ? format(selectedDate, "MMMM d, yyyy") : "Select a date"}
              </CardTitle>
              <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>
                {selectedDateEvents.length} event{selectedDateEvents.length !== 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
              {selectedDateEvents.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: { sm: 4 }, color: 'text.secondary' }}>
                  <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, mx: 'auto', mb: { sm: 1 }, opacity: 0.5 }} />
                  <Box component="p" sx={{ fontSize: { sm: '0.875rem' } }}>No events on this date</Box>
                </Box>
              ) : (
                selectedDateEvents.map((event) => (
                  <Box
                    key={event.id}
                    sx={{ p: { sm: 2 }, border: 1, borderColor: 'divider', borderRadius: 2, display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 }, transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { sm: 1 } }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 } }}>
                          <Box
                            sx={{ width: { xs: 16, sm: 12 }, height: { xs: 16, sm: 12 }, borderRadius: '50%', bgcolor: getEventTypeColor(event.event_type) }}
                          />
                          <Box component="h4" sx={{ fontWeight: 600, fontSize: { sm: '1rem' } }}>{event.title}</Box>
                        </Box>
                        {event.description && (
                          <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
                            {event.description}
                          </Box>
                        )}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: { sm: 1 } }}>
                          <Badge variant="outline" sx={{ fontSize: { sm: '0.75rem' } }}>
                            {event.event_type}
                          </Badge>
                          {event.is_public_holiday && (
                            <Badge variant="destructive" sx={{ fontSize: { sm: '0.75rem' } }}>
                              Public Holiday
                            </Badge>
                          )}
                          {event.start_date !== event.end_date && (
                            <Badge variant="secondary" sx={{ fontSize: { sm: '0.75rem' } }}>
                              {formatDbDate(event.start_date, "MMM d")} - {formatDbDate(event.end_date, "MMM d")}
                            </Badge>
                          )}
                        </Box>
                      </Box>
                      {canManage && !event.is_public_holiday && (
                        <Box sx={{ display: 'flex', gap: { sm: 0.5 } }}>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit ${event.title}`}
                            onClick={() => handleEditEvent(event)}
                          >
                            <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${event.title}`}
                            onClick={() => setDeleteConfirm(event.id)}
                          >
                            <DeleteIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                        </Box>
                      )}
                    </Box>
                  </Box>
                ))
              )}
            </CardContent>
          </Card>
        </Box>

        {/* Upcoming Events */}
        <CalendarMonthEvents
          events={events}
          selectedMonth={selectedMonth}
          isLoading={isLoading}
          onSelectDate={setSelectedDate}
          getEventTypeColor={getEventTypeColor}
        />
      </Box>

      <CalendarEventDialog
        open={eventDialogOpen}
        onOpenChange={setEventDialogOpen}
        event={editingEvent}
      />

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Event</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this event? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default Calendar;
