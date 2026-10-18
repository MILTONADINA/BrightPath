import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import {
  useCalendarEvents,
  useDeleteCalendarEvent,
  type CalendarEvent,
} from "@/hooks/useCalendarEvents";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { CalendarEventDialog } from "@/components/calendar/CalendarEventDialog";
import { format } from "date-fns";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";

interface EventsListProps {
  selectedDate?: Date;
}

export default function EventsList({ selectedDate }: EventsListProps) {
  useAuth();
  const deleteMutation = useDeleteCalendarEvent();

  const [viewEvent, setViewEvent] = useState<CalendarEvent | null>(null);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);

  const dateStr = selectedDate ? format(selectedDate, "yyyy-MM-dd") : undefined;
  const { data: events, isLoading, error, refetch } = useCalendarEvents(
    dateStr,
    dateStr
  );

  const getTypeBadge = (type: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      holiday: "destructive",
      exam: "default",
      meeting: "secondary",
      event: "outline",
    };
    return <Badge variant={variants[type] || "outline"}>{type}</Badge>;
  };

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading events...</Box>;
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Events unavailable"
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table role="table" aria-label="Calendar events list">
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Start Date</TableHead>
              <TableHead>End Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events?.map((event) => (
              <TableRow key={event.id}>
                <TableCell sx={{ fontWeight: 500 }}>{event.title}</TableCell>
                <TableCell>{getTypeBadge(event.event_type)}</TableCell>
                <TableCell>{formatDbDate(event.start_date, "PP")}</TableCell>
                <TableCell>{formatDbDate(event.end_date, "PP")}</TableCell>
                <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {event.description || "-"}
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Button variant="ghost" size="icon" aria-label="View event" onClick={() => setViewEvent(event)}>
                      <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Edit event" onClick={() => setEditEvent(event)}>
                      <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete event" onClick={() => setDeleteTarget(event)}>
                      <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
            {events?.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  No events found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      <Dialog open={!!viewEvent} onOpenChange={(open) => !open && setViewEvent(null)}>
        <DialogContent aria-label="Event details">
          <DialogHeader>
            <DialogTitle>{viewEvent?.title}</DialogTitle>
            <DialogDescription>
              {viewEvent ? viewEvent.event_type : ""}
            </DialogDescription>
          </DialogHeader>
          {viewEvent && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box>
                <strong>Start:</strong> {formatDbDate(viewEvent.start_date, "PP")}
              </Box>
              <Box>
                <strong>End:</strong> {formatDbDate(viewEvent.end_date, "PP")}
              </Box>
              <Box>
                <strong>Description:</strong> {viewEvent.description || "-"}
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>

      {editEvent && (
        <CalendarEventDialog
          open={!!editEvent}
          onOpenChange={(open) => !open && setEditEvent(null)}
          event={editEvent}
        />
      )}

      <ConfirmationDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete event"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.`
            : undefined
        }
        confirmText="Delete"
        variant="destructive"
        errorReported
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteMutation.mutateAsync(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </Box>
  );
}
