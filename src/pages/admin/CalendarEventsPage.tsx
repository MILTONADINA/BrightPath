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
import Box from "@mui/material/Box";

interface CalendarEvent { id: string; title: string; description?: string; event_type?: string; start_date: string; end_date?: string; location?: string; is_all_day?: boolean; participants_count?: number; }

export default function CalendarEventsPage() {
  const { t } = useTranslation('pages');
  const today = new Date().toISOString().split("T")[0];
  const nextMonth = addDays(new Date(), 30).toISOString().split("T")[0];
  const { data: events, isLoading, error: eventsError } = useCalendarEvents(today, nextMonth);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Calendar Events" description="View and manage school calendar events" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>All Events</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Today</CardTitle>
            <TodayIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{todayEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This Week</CardTitle>
            <UpcomingIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{thisWeek.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>All Day Events</CardTitle>
            <GroupIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedEvents.filter(e => e.is_all_day).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Upcoming Events</CardTitle><CardDescription>{typedEvents.length} events in the next 30 days</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Event</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>All Day</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.slice(0, 30).map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>{format(new Date(event.start_date), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{event.title}</TableCell>
                    <TableCell><Badge className={typeColors[event.event_type || ""] || "bg-gray-100 text-gray-800"}>{event.event_type || "Event"}</Badge></TableCell>
                    <TableCell>{event.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{event.is_all_day ? <Badge variant="outline">All Day</Badge> : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EventIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No upcoming events</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
