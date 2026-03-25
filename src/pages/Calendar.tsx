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
import { format, startOfMonth, endOfMonth, isSameDay, isWeekend } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { Box } from "@mui/material";

const Calendar = () => {
  const { hasRole, profile } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | undefined>();
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const monthStart = format(startOfMonth(selectedMonth), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(selectedMonth), "yyyy-MM-dd");
  
  const { data: events = [], isLoading, error: eventsError } = useCalendarEvents(monthStart, monthEnd);
  const { data: calendarSettings, error: settingsError } = useCalendarSettings();
  const deleteMutation = useDeleteCalendarEvent();

  const canManage = hasRole('admin') || hasRole('principal');

  // Show error state if critical data fails to load
  if (eventsError && !profile?.tenant_id) {
    return (
      <ErrorState
        error={eventsError as Error}
        title="Failed to load calendar"
        message="Unable to load calendar events. Please try again."
        retry={() => window.location.reload()}
      />
    );
  }

  // Get events for selected date
  const selectedDateEvents = selectedDate
    ? events.filter((event) => {
        const eventStart = new Date(event.start_date);
        const eventEnd = new Date(event.end_date);
        return selectedDate >= eventStart && selectedDate <= eventEnd;
      })
    : [];

  // Check if date is weekend based on country settings
  const isWeekendDay = (date: Date) => {
    const weekendDays = calendarSettings?.weekend_days || [0, 6]; // Default: Sunday(0), Saturday(6)
    return weekendDays.includes(date.getDay());
  };

  // Get event type color
  const getEventTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      holiday: "bg-red-500",
      exam: "bg-orange-500",
      term_start: "bg-green-500",
      term_end: "bg-indigo-500",
      meeting: "bg-purple-500",
      sports: "bg-cyan-500",
      cultural: "bg-pink-500",
      custom: "bg-slate-500",
    };
    return colors[type] || "bg-slate-500";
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
                  hasEvent: events.map((e) => new Date(e.start_date)),
                  weekend: (date) => isWeekendDay(date),
                  holiday: events
                    .filter((e) => e.is_public_holiday)
                    .map((e) => new Date(e.start_date)),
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
                    className="hover:bg-accent" sx={{ p: { sm: 2 }, border: 1, borderColor: 'divider', borderRadius: 2, display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 }, transition: 'color 150ms, background-color 150ms' }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { sm: 1 } }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 } }}>
                          <div
                            className={`w-4 h-4 sm:w-3 sm:h-3 rounded-full ${getEventTypeColor(event.event_type)}`}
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
                              {format(new Date(event.start_date), "MMM d")} - {format(new Date(event.end_date), "MMM d")}
                            </Badge>
                          )}
                        </Box>
                      </Box>
                      {canManage && !event.is_public_holiday && (
                        <Box sx={{ display: 'flex', gap: { sm: 0.5 } }}>
                          <Button
                            size="sm"
                            variant="ghost"
                            
                            onClick={() => handleEditEvent(event)}
                          >
                            <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            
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
                    className="hover:bg-accent" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: { sm: 1.5 }, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'color 150ms, background-color 150ms', cursor: 'pointer' }}
                    onClick={() => setSelectedDate(new Date(event.start_date))}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1.5 } }}>
                      <div className={`w-4 h-4 sm:w-3 sm:h-3 rounded-full ${getEventTypeColor(event.event_type)}`} />
                      <div>
                        <Box sx={{ fontWeight: 500, fontSize: { sm: '1rem' } }}>{event.title}</Box>
                        <Box sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                          {format(new Date(event.start_date), "MMM d")}
                          {event.start_date !== event.end_date && 
                            ` - ${format(new Date(event.end_date), "MMM d")}`}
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
            <AlertDialogAction onClick={handleDelete} className="text-destructive-foreground hover:bg-destructive/90" sx={{ bgcolor: 'error.main' }}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default Calendar;