/**
 * School Calendar
 * View and manage school-wide calendar events
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import EventIcon from "@mui/icons-material/Event";
import AddIcon from "@mui/icons-material/Add";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CircularProgress from "@mui/material/CircularProgress";
import { IconButton, Tooltip } from "@mui/material";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useCalendarEvents,
  useCreateCalendarEvent,
} from "@/hooks/useCalendarEvents";
import { format, addMonths, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { useTranslation } from "react-i18next";

const eventTypeColors: Record<string, string> = {
  academic: "bg-blue-500",
  holiday: "bg-red-500",
  sports: "bg-green-500",
  cultural: "bg-purple-500",
  meeting: "bg-orange-500",
  exam: "bg-yellow-500",
  other: "bg-gray-500",
};

export default function SchoolCalendar() {
  const { t } = useTranslation('pages');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    event_type: "academic",
    start_date: "",
    end_date: "",
  });

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);

  const { data: events, isLoading, error: eventsError } = useCalendarEvents(
    monthStart.toISOString(),
    monthEnd.toISOString()
  );
  const createEvent = useCreateCalendarEvent();

  const handlePrevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const handleNextMonth = () => setCurrentDate(addMonths(currentDate, 1));

  const handleCreate = () => {
    createEvent.mutate(
      {
        title: newEvent.title,
        description: newEvent.description,
        event_type: newEvent.event_type,
        start_date: newEvent.start_date,
        end_date: newEvent.end_date || newEvent.start_date,
        is_recurring: false,
        is_public_holiday: false,
        sync_to_calendar: false,
        reminder_enabled: false,
      },
      {
        onSuccess: () => {
          setShowCreateDialog(false);
          setNewEvent({
            title: "",
            description: "",
            event_type: "academic",
            start_date: "",
            end_date: "",
          });
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  // Error state
  if (eventsError) {
    return (
      <ErrorState
        error={eventsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  // Group events by date
  const eventsByDate = (events || []).reduce((acc, event) => {
    const dateKey = event.start_date?.split("T")[0];
    if (!dateKey) return acc;
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(event);
    return acc;
  }, {} as Record<string, typeof events>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="School Calendar"
          description="View and manage school events and activities"
        />
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon className="h-4 w-4 mr-2" />
          Add Event
        </Button>
      </div>

      {/* Month Navigation */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-3">
          <Tooltip title="Previous Month">
            <IconButton onClick={handlePrevMonth} aria-label="Previous Month">
              <ChevronLeftIcon />
            </IconButton>
          </Tooltip>
          <CardTitle className="flex items-center gap-2">
            <CalendarMonthIcon className="h-5 w-5" />
            {format(currentDate, "MMMM yyyy")}
          </CardTitle>
          <Tooltip title="Next Month">
            <IconButton onClick={handleNextMonth} aria-label="Next Month">
              <ChevronRightIcon />
            </IconButton>
          </Tooltip>
        </CardHeader>
        <CardContent>
          {Object.keys(eventsByDate).length > 0 ? (
            <div className="space-y-4">
              {Object.entries(eventsByDate)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([date, dayEvents]) => (
                  <div key={date} className="border rounded-lg p-4">
                    <div className="font-medium text-sm text-muted-foreground mb-2">
                      {format(new Date(date), "EEEE, MMMM d")}
                    </div>
                    <div className="space-y-2">
                      {dayEvents?.map((event) => (
                        <div
                          key={event.id}
                          className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50"
                        >
                          <div
                            className={`w-2 h-2 rounded-full ${
                              eventTypeColors[event.event_type || "other"]
                            }`}
                          />
                          <div className="flex-1">
                            <div className="font-medium">{event.title}</div>
                            {event.description && (
                              <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                                {event.description}
                              </div>
                            )}
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {event.event_type}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <EventIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No events this month</p>
              <p className="text-sm mt-2">Add events to see them on the calendar</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Calendar Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Event Title</Label>
              <Input
                id="title"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                placeholder="e.g., Mid-Term Exams"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newEvent.description}
                onChange={(e) =>
                  setNewEvent({ ...newEvent, description: e.target.value })
                }
                placeholder="Event details..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={newEvent.start_date}
                  onChange={(e) =>
                    setNewEvent({ ...newEvent, start_date: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={newEvent.end_date}
                  onChange={(e) =>
                    setNewEvent({ ...newEvent, end_date: e.target.value })
                  }
                />
              </div>
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!newEvent.title || !newEvent.start_date || createEvent.isPending}
            >
              {createEvent.isPending ? "Adding..." : "Add Event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
