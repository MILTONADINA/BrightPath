import { useAuth } from "@/contexts/AuthContext";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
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
import { format } from "date-fns";
import { Box } from "@mui/material";

interface EventsListProps {
  selectedDate?: Date;
}

export default function EventsList({ selectedDate }: EventsListProps) {
  const { profile } = useAuth();
  
  const dateStr = selectedDate ? format(selectedDate, "yyyy-MM-dd") : undefined;
  const { data: events, isLoading } = useCalendarEvents(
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
                <TableCell>{format(new Date(event.start_date), "PP")}</TableCell>
                <TableCell>{format(new Date(event.end_date), "PP")}</TableCell>
                <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {event.description || "-"}
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Button variant="ghost" size="icon" aria-label="View event">
                      <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Edit event">
                      <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete event">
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
    </Box>
  );
}
