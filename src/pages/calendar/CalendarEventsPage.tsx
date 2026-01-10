/**
 * Calendar Events Page
 * View and manage calendar events
 */

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { ErrorState } from "@/components/shared/ErrorState";
import EventIcon from "@mui/icons-material/Event";
import TodayIcon from "@mui/icons-material/Today";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCalendarEvents, useDeleteCalendarEvent } from "@/hooks/useCalendarEvents";
import { format, isToday, isFuture, isPast } from "date-fns";
import { useTranslation } from "react-i18next";

interface CalendarEventItem { id: string; title: string; description?: string; start_date: string; end_date?: string; event_type?: string; is_all_day?: boolean; location?: string }

export default function CalendarEventsPage() {
  const { t } = useTranslation('pages');
  const { data: events, isLoading, error: eventsError } = useCalendarEvents();
  const deleteEvent = useDeleteCalendarEvent();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedEvents = (events || []) as CalendarEventItem[];
  const todayEvents = typedEvents.filter(e => isToday(new Date(e.start_date)));
  const upcomingEvents = typedEvents.filter(e => isFuture(new Date(e.start_date)));
  const pastEvents = typedEvents.filter(e => isPast(new Date(e.start_date)));

  const typeColors: Record<string, string> = { holiday: "bg-red-100 text-red-800", exam: "bg-purple-100 text-purple-800", meeting: "bg-blue-100 text-blue-800", event: "bg-green-100 text-green-800", deadline: "bg-orange-100 text-orange-800", other: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Calendar" description="View school events" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today</CardTitle>
            <TodayIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{todayEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming</CardTitle>
            <EventIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{upcomingEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Past</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{pastEvents.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Events</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Type</TableHead><TableHead>Location</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{format(new Date(e.start_date), "MMM d, yyyy")} {!e.is_all_day && format(new Date(e.start_date), "h:mm a")}</TableCell>
                    <TableCell className="font-medium">{e.title}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{e.description || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={typeColors[e.event_type || "other"] || ""}>{e.event_type || "event"}</Badge></TableCell>
                    <TableCell>{e.location || "-"}</TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => deleteEvent.mutate(e.id)} className="text-red-600">
                        <DeleteIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><CalendarTodayIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No events</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
