import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import PublicIcon from "@mui/icons-material/Public";
import { Calendar as CalendarIcon } from "lucide-react";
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
      <div className="space-y-8 sm:space-y-7 md:space-y-6">
        <div className="flex flex-col gap-5 sm:gap-4 md:gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold flex items-center gap-4 sm:gap-3 md:gap-2">
              <CalendarIcon className="h-10 w-10 sm:h-9 sm:w-9 md:h-8 md:w-8" />
              School Calendar
            </h1>
            <p className="text-xl sm:text-lg md:text-base text-muted-foreground mt-3 sm:mt-2 md:mt-1">
              View holidays, exams, events, and important dates
            </p>
          </div>
          {canManage && (
            <Button 
              onClick={handleCreateEvent}
              className="w-full sm:w-auto text-xl sm:text-lg md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[40px] touch-manipulation"
            >
              <AddIcon className="mr-3 sm:mr-2 h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4" />
              Add Event
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-5 md:gap-6">
          {/* Calendar View */}
          <Card className="lg:col-span-2">
            <CardHeader className="p-6 sm:p-5 md:p-6">
              <CardTitle className="text-3xl sm:text-2xl md:text-xl">Calendar</CardTitle>
              <CardDescription className="text-lg sm:text-base md:text-sm">
                Select a date to view events. {calendarSettings?.weekend_days && calendarSettings.weekend_days.length > 0 && (
                  <span className="flex items-center gap-2 sm:gap-1 mt-2 sm:mt-1">
                    <PublicIcon className="h-4 w-4 sm:h-3 sm:w-3" />
                    Weekends: {calendarSettings.weekend_days.map(d => 
                      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]
                    ).join(", ")}
                  </span>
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
                className="rounded-md border"
              />
            </CardContent>
          </Card>

          {/* Events List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-xl sm:text-lg md:text-xl">
                {selectedDate ? format(selectedDate, "MMMM d, yyyy") : "Select a date"}
              </CardTitle>
              <CardDescription className="text-base sm:text-sm">
                {selectedDateEvents.length} event{selectedDateEvents.length !== 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-3">
              {selectedDateEvents.length === 0 ? (
                <div className="text-center py-10 sm:py-8 text-muted-foreground">
                  <CalendarIcon className="h-14 w-14 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-2 opacity-50" />
                  <p className="text-base sm:text-sm">No events on this date</p>
                </div>
              ) : (
                selectedDateEvents.map((event) => (
                  <div
                    key={event.id}
                    className="p-5 sm:p-4 border rounded-lg space-y-3 sm:space-y-2 hover:bg-accent transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3 sm:gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 sm:gap-2">
                          <div
                            className={`w-4 h-4 sm:w-3 sm:h-3 rounded-full ${getEventTypeColor(event.event_type)}`}
                          />
                          <h4 className="font-semibold text-lg sm:text-base">{event.title}</h4>
                        </div>
                        {event.description && (
                          <p className="text-base sm:text-sm text-muted-foreground mt-2 sm:mt-1">
                            {event.description}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 mt-3 sm:mt-2">
                          <Badge variant="outline" className="text-sm sm:text-xs">
                            {event.event_type}
                          </Badge>
                          {event.is_public_holiday && (
                            <Badge variant="destructive" className="text-sm sm:text-xs">
                              Public Holiday
                            </Badge>
                          )}
                          {event.start_date !== event.end_date && (
                            <Badge variant="secondary" className="text-sm sm:text-xs">
                              {format(new Date(event.start_date), "MMM d")} - {format(new Date(event.end_date), "MMM d")}
                            </Badge>
                          )}
                        </div>
                      </div>
                      {canManage && !event.is_public_holiday && (
                        <div className="flex gap-2 sm:gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="touch-manipulation"
                            onClick={() => handleEditEvent(event)}
                          >
                            <EditIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="touch-manipulation"
                            onClick={() => setDeleteConfirm(event.id)}
                          >
                            <DeleteIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Upcoming Events */}
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl sm:text-xl">All Events This Month</CardTitle>
            <CardDescription className="text-base sm:text-sm">
              {events.length} event{events.length !== 1 ? "s" : ""} in {format(selectedMonth, "MMMM yyyy")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-10 sm:py-8 text-muted-foreground">Loading...</div>
            ) : events.length === 0 ? (
              <div className="text-center py-10 sm:py-8 text-muted-foreground">
                <CalendarIcon className="h-16 w-16 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-2 opacity-50" />
                <p>No events this month</p>
              </div>
            ) : (
              <div className="space-y-3 sm:space-y-2">
                {events.map((event) => (
                  <div
                    key={event.id}
                    className="flex items-center justify-between p-5 sm:p-3 border rounded-lg hover:bg-accent transition-colors cursor-pointer"
                    onClick={() => setSelectedDate(new Date(event.start_date))}
                  >
                    <div className="flex items-center gap-4 sm:gap-3">
                      <div className={`w-4 h-4 sm:w-3 sm:h-3 rounded-full ${getEventTypeColor(event.event_type)}`} />
                      <div>
                        <div className="font-medium text-lg sm:text-base">{event.title}</div>
                        <div className="text-base sm:text-sm text-muted-foreground">
                          {format(new Date(event.start_date), "MMM d")}
                          {event.start_date !== event.end_date && 
                            ` - ${format(new Date(event.end_date), "MMM d")}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-sm sm:text-xs">
                        {event.event_type}
                      </Badge>
                      {event.is_public_holiday && (
                        <Badge variant="destructive" className="text-sm sm:text-xs">
                          Holiday
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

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
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default Calendar;