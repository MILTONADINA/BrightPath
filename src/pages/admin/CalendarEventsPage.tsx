/**
 * Calendar Events
 * View and manage school calendar events
 */

import EventIcon from "@mui/icons-material/Event";
import { ErrorState } from "@/components/shared/ErrorState";
import TodayIcon from "@mui/icons-material/Today";
import UpcomingIcon from "@mui/icons-material/NextPlan";
import GroupIcon from "@mui/icons-material/Group";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { format, addDays } from "date-fns";
import { useTranslation } from "react-i18next";

interface CalendarEvent { id: string; title: string; description?: string; event_type?: string; start_date: string; end_date?: string; location?: string; is_all_day?: boolean; participants_count?: number; }

export default function CalendarEventsPage() {
  const { t } = useTranslation('pages');
  const today = new Date().toISOString().split("T")[0];
  const nextMonth = addDays(new Date(), 30).toISOString().split("T")[0];
  const { data: events, isLoading, error: eventsError } = useCalendarEvents(today, nextMonth);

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
  const typedEvents = (events || []) as CalendarEvent[];
  const todayEvents = typedEvents.filter(e => e.start_date?.startsWith(today));
  const thisWeek = typedEvents.filter(e => {
    const eventDate = new Date(e.start_date);
    const now = new Date();
    const weekEnd = addDays(now, 7);
    return eventDate >= now && eventDate <= weekEnd;
  });

  const typeColors: Record<string, string> = { holiday: "bg-red-100 text-red-800", exam: "bg-orange-100 text-orange-800", meeting: "bg-blue-100 text-blue-800", event: "bg-purple-100 text-purple-800", deadline: "bg-yellow-100 text-yellow-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Calendar Events" description="View and manage school calendar events" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">All Events</CardTitle>
            <EventIcon className="h-4 w-4 text-blue-500" />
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
            <CardTitle className="text-sm font-medium">This Week</CardTitle>
            <UpcomingIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{thisWeek.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">All Day Events</CardTitle>
            <GroupIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedEvents.filter(e => e.is_all_day).length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Upcoming Events</CardTitle><CardDescription>{typedEvents.length} events in the next 30 days</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Event</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead><TableHead className="text-center">All Day</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.slice(0, 30).map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>{format(new Date(event.start_date), "MMM d, yyyy")}</TableCell>
                    <TableCell className="font-medium">{event.title}</TableCell>
                    <TableCell><Badge className={typeColors[event.event_type || ""] || "bg-gray-100 text-gray-800"}>{event.event_type || "Event"}</Badge></TableCell>
                    <TableCell>{event.location || "-"}</TableCell>
                    <TableCell className="text-center">{event.is_all_day ? <Badge variant="outline">All Day</Badge> : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><EventIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No upcoming events</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
