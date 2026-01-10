/**
 * Calendar Events Manager
 * View and manage school calendar events
 */

import EventIcon from "@mui/icons-material/Event";
import { ErrorState } from "@/components/shared/ErrorState";
import TodayIcon from "@mui/icons-material/Today";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import PeopleIcon from "@mui/icons-material/People";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { format, startOfMonth, endOfMonth, isAfter, isBefore } from "date-fns";
import { useTranslation } from "react-i18next";

interface CalendarEvent { id: string; title: string; description?: string; start_date: string; end_date?: string; event_type?: string; is_all_day?: boolean; location?: string; attendees?: unknown[] }

export default function CalendarEventsManager() {
  const { t } = useTranslation('pages');
  const now = new Date();
  const startDate = startOfMonth(now).toISOString();
  const endDate = endOfMonth(now).toISOString();
  const { data: events, isLoading, error: eventsError } = useCalendarEvents(startDate, endDate);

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
  const upcoming = typedEvents.filter(e => isAfter(new Date(e.start_date), now));
  const past = typedEvents.filter(e => isBefore(new Date(e.start_date), now));
  const allDay = typedEvents.filter(e => e.is_all_day);

  const typeColors: Record<string, string> = { academic: "bg-blue-100 text-blue-800", holiday: "bg-green-100 text-green-800", exam: "bg-red-100 text-red-800", event: "bg-purple-100 text-purple-800", meeting: "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Calendar Events" description="View and manage school calendar events" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <EventIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming</CardTitle>
            <TodayIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{upcoming.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Past</CardTitle>
            <EventAvailableIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{past.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">All Day</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{allDay.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Events This Month</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead><TableHead className="text-center">All Day</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{format(new Date(e.start_date), "MMM d, yyyy")}</TableCell>
                    <TableCell className="font-medium">{e.title}</TableCell>
                    <TableCell><Badge className={typeColors[e.event_type || ""] || ""}>{e.event_type || "event"}</Badge></TableCell>
                    <TableCell>{e.location || "-"}</TableCell>
                    <TableCell className="text-center">{e.is_all_day ? "✓" : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><EventIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No events this month</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
