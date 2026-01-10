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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useEvents,
  useCreateEvent,
  useDeleteEvent,
  useUpcomingEvents,
} from "@/hooks/queries/useEvents";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

const eventTypeColors: Record<string, string> = {
  academic: "bg-blue-100 text-blue-800",
  sports: "bg-green-100 text-green-800",
  cultural: "bg-purple-100 text-purple-800",
  meeting: "bg-orange-100 text-orange-800",
  holiday: "bg-red-100 text-red-800",
  other: "bg-gray-100 text-gray-800",
};

export default function EventManagement() {
  const { t } = useTranslation('pages');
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

  const { data: events, isLoading, error: eventsError } = useEvents();
  const { data: upcomingEvents } = useUpcomingEvents(undefined, 5);
  const createEvent = useCreateEvent();
  const deleteEvent = useDeleteEvent();

  const handleCreate = () => {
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Event Management"
        description="Create and manage school events"
        actions={
          <Button onClick={() => setShowCreateDialog(true)}>
            <AddIcon className="h-4 w-4 mr-2" />
            New Event
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <EventIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{events?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming</CardTitle>
            <CalendarMonthIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {upcomingEvents?.length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {events?.filter((e: { start_date: string }) => {
                const eventDate = new Date(e.start_date);
                const now = new Date();
                return (
                  eventDate.getMonth() === now.getMonth() &&
                  eventDate.getFullYear() === now.getFullYear()
                );
              }).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Events Table */}
      <Card>
        <CardHeader>
          <CardTitle>Events</CardTitle>
          <CardDescription>{events?.length || 0} events found</CardDescription>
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
                  <TableHead className="text-right">Actions</TableHead>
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
                        <div className="font-medium">{event.title}</div>
                        {event.description && (
                          <div className="text-xs text-muted-foreground truncate max-w-[250px]">
                            {event.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={eventTypeColors[event.event_type] || eventTypeColors.other}>
                        {event.event_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(event.start_date), "MMM d, yyyy")}
                      {event.end_date && event.end_date !== event.start_date && (
                        <span className="text-muted-foreground">
                          {" - "}
                          {format(new Date(event.end_date), "MMM d, yyyy")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{event.location || "-"}</TableCell>
                    <TableCell className="text-right">
                      <Tooltip title="Delete Event">
                        <IconButton
                          className="text-red-600"
                          onClick={() => setDeleteEventId(event.id)}
                          aria-label="Delete event"
                          size="small"
                        >
                          <DeleteIcon className="h-4 w-4" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <EventIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No events found</p>
              <p className="text-sm mt-2">Create your first event to get started</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Event Title</Label>
              <Input
                id="title"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                placeholder="e.g., Annual Sports Day"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newEvent.description}
                onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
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
                  onChange={(e) => setNewEvent({ ...newEvent, start_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={newEvent.end_date}
                  onChange={(e) => setNewEvent({ ...newEvent, end_date: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                value={newEvent.location}
                onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                placeholder="e.g., Main Auditorium"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={!newEvent.title || createEvent.isPending}>
              {createEvent.isPending ? "Creating..." : "Create Event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
            <AlertDialogAction className="bg-destructive" onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
