import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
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
import { Eye, Trash2, Edit } from "lucide-react";
import { format } from "date-fns";

interface EventsListProps {
  selectedDate?: Date;
}

export default function EventsList({ selectedDate }: EventsListProps) {
  const { data: events, isLoading } = useQuery({
    queryKey: ["events-list", selectedDate],
    queryFn: async () => {
      let query = supabase
        .from("calendar_events")
        .select("id, tenant_id, title, description, event_type, start_date, end_date, is_recurring, recurrence_rule, color, is_public_holiday, country_code, class_section_id, created_by, created_at, updated_at, meeting_url, meeting_platform, sync_to_calendar, reminder_enabled, reminder_hours_before")
        .order("start_date", { ascending: false });

      if (selectedDate) {
        const dateStr = format(selectedDate, "yyyy-MM-dd");
        query = query
          .lte("start_date", dateStr)
          .gte("end_date", dateStr);
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      return data;
    },
  });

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
    return <div className="text-center py-8">Loading events...</div>;
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Calendar events list">
          <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Start Date</TableHead>
          <TableHead>End Date</TableHead>
          <TableHead>Description</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events?.map((event) => (
          <TableRow key={event.id}>
            <TableCell className="font-medium">{event.title}</TableCell>
            <TableCell>{getTypeBadge(event.event_type)}</TableCell>
            <TableCell>{format(new Date(event.start_date), "PP")}</TableCell>
            <TableCell>{format(new Date(event.end_date), "PP")}</TableCell>
            <TableCell className="max-w-xs truncate">
              {event.description || "-"}
            </TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="icon" aria-label="View event">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Edit event">
                  <Edit className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Delete event">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
        {events?.length === 0 && (
          <TableRow>
            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
              No events found
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
      </div>
    </div>
  );
}
