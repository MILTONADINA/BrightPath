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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="School Calendar"
          description="View and manage school events and activities"
        />
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Event
        </Button>
      </Box>

      {/* Month Navigation */}
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', py: 1.5 }}>
          <Tooltip title="Previous Month">
            <IconButton onClick={handlePrevMonth} aria-label="Previous Month">
              <ChevronLeftIcon />
            </IconButton>
          </Tooltip>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarMonthIcon sx={{ height: 20, width: 20 }} />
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
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {Object.entries(eventsByDate)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([date, dayEvents]) => (
                  <Box key={date} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                    <Box sx={{ fontWeight: 500, fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                      {format(new Date(date), "EEEE, MMMM d")}
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {dayEvents?.map((event) => (
                        <Box
                          key={event.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: '6px', '&:hover': { bgcolor: 'action.hover' } }}>
                          <div
                            className={`w-2 h-2 rounded-full ${
                              eventTypeColors[event.event_type || "other"]
                            }`}
                          />
                          <Box sx={{ flex: 1 }}>
                            <Box sx={{ fontWeight: 500 }}>{event.title}</Box>
                            {event.description && (
                              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                                {event.description}
                              </Box>
                            )}
                          </Box>
                          <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                            {event.event_type}
                          </Badge>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <EventIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No events this month</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Add events to see them on the calendar</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Calendar Event</DialogTitle>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Event Title</Label>
              <Input
                id="title"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                placeholder="e.g., Mid-Term Exams"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newEvent.description}
                onChange={(e) =>
                  setNewEvent({ ...newEvent, description: e.target.value })
                }
                placeholder="Event details..."
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={newEvent.start_date}
                  onChange={(e) =>
                    setNewEvent({ ...newEvent, start_date: e.target.value })
                  }
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={newEvent.end_date}
                  onChange={(e) =>
                    setNewEvent({ ...newEvent, end_date: e.target.value })
                  }
                />
              </Box>
            </Box>

          </Box>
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
    </Box>
  );
}
