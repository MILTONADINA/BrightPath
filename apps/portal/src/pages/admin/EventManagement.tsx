/**
 * Event Management
 * Create and manage school events and calendar activities
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import EventIcon from "@mui/icons-material/Event";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import PeopleIcon from "@mui/icons-material/People";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { IconButton, Tooltip } from "@mui/material";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useEvents,
  useCreateEvent,
  useDeleteEvent,
  useUpcomingEvents,
} from "@/hooks/queries/useEvents";
import { toast } from "sonner";
import { CreateEventDialog } from "./CreateEventDialog";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";

const eventTypeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  academic: "secondary",
  sports: "success",
  cultural: "secondary",
  meeting: "warning",
  holiday: "destructive",
  other: "outline",
};
const EVENT_MONTH_WINDOW = 200;
const UPCOMING_EVENT_WINDOW = 5;

export default function EventManagement() {
  const { locale } = useTenantConfig();
  const currentMonth = tenantToday(locale.timezone).slice(0, 7);

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [deleteEventId, setDeleteEventId] = useState<string | null>(null);
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    event_type: "academic",
    start_date: "",
    end_date: "",
    location: "",
    is_all_day: false,
  });

  const { data: events, isLoading, error, refetch } = useEvents();
  const { data: upcomingEvents, isLoading: upcomingLoading, error: upcomingError, refetch: refetchUpcoming } = useUpcomingEvents(UPCOMING_EVENT_WINDOW);
  const createEvent = useCreateEvent();
  const deleteEvent = useDeleteEvent();

  const handleCreate = () => {
    if (!newEvent.title || !newEvent.start_date || !newEvent.end_date) {
      toast.error("Title, start date and end date are required");
      return;
    }
    if (newEvent.end_date < newEvent.start_date) {
      toast.error("End date must be on or after the start date");
      return;
    }
    createEvent.mutate(newEvent as unknown as Parameters<typeof createEvent.mutate>[0], {
      onSuccess: () => {
        setShowCreateDialog(false);
        setNewEvent({
          title: "",
          description: "",
          event_type: "academic",
          start_date: "",
          end_date: "",
          location: "",
          is_all_day: false,
        });
      },
    });
  };

  const handleDelete = () => {
    if (deleteEventId) {
      deleteEvent.mutate(deleteEventId, {
        onSuccess: () => setDeleteEventId(null),
      });
    }
  };

  if (isLoading || upcomingLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  const readError = error ?? upcomingError;
  if (readError) {
    // INV-TRUTH-001: a failed event window is unknown, not an empty calendar or zero upcoming count.
    return (
      <ErrorState
        error={readError}
        title="Events unavailable"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetch(), refetchUpcoming()])}
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Event Management"
        description="Create and manage school events"
        actions={
          <Button onClick={() => setShowCreateDialog(true)}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Event
          </Button>
        }
      />

      {/* INV-TRUTH-004: both event responses are capped; their counts must name the month/page window rather than masquerade as complete totals. */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Events loaded this month ({EVENT_MONTH_WINDOW} maximum)</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{events?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming events loaded ({UPCOMING_EVENT_WINDOW} maximum)</CardTitle>
            <CalendarMonthIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {upcomingEvents?.length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This month within loaded page ({EVENT_MONTH_WINDOW} maximum)</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {events?.filter((e: { start_date: string }) => {
                return e.start_date.slice(0, 7) === currentMonth;
              }).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Events Table */}
      <Card>
        <CardHeader>
          <CardTitle>Events</CardTitle>
          <CardDescription>{events?.length || 0} {(events?.length || 0) === 1 ? "event" : "events"} loaded this month ({EVENT_MONTH_WINDOW} maximum)</CardDescription>
        </CardHeader>
        <CardContent>
          {events && events.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(events as Array<{
                  id: string;
                  title: string;
                  description?: string;
                  event_type: string;
                  start_date: string;
                  end_date?: string;
                  location?: string;
                }>).map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>
                      <div>
                        <Box sx={{ fontWeight: 500 }}>{event.title}</Box>
                        {event.description && (
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '250px' }}>
                            {event.description}
                          </Box>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={eventTypeColors[event.event_type] || eventTypeColors.other}>
                        {event.event_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {formatDbDate(event.start_date, "MMM d, yyyy")}
                      {event.end_date && event.end_date !== event.start_date && (
                        <Box component="span" sx={{ color: 'text.secondary' }}>
                          {" - "}
                          {formatDbDate(event.end_date, "MMM d, yyyy")}
                        </Box>
                      )}
                    </TableCell>
                    <TableCell>{event.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Delete Event">
                        <IconButton
                          sx={{ color: 'error.main' }}
                          onClick={() => setDeleteEventId(event.id)}
                          aria-label="Delete event"
                          size="small"
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <EventIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No events found</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Create your first event to get started</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CreateEventDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        newEvent={newEvent}
        setNewEvent={setNewEvent}
        onSubmit={handleCreate}
        isPending={createEvent.isPending}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteEventId} onOpenChange={() => setDeleteEventId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Event?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The event and all associated data will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction sx={{ bgcolor: 'error.main' }} onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
