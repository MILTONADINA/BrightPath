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
import Box from "@mui/material/Box";

interface CalendarEventItem { id: string; title: string; description?: string; start_date: string; end_date?: string; event_type?: string; is_all_day?: boolean; location?: string }

export default function CalendarEventsPage() {
  const { t } = useTranslation('pages');
  const { data: events, isLoading, error: eventsError } = useCalendarEvents();
  const deleteEvent = useDeleteCalendarEvent();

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
  const typedEvents = (events || []) as CalendarEventItem[];
  const todayEvents = typedEvents.filter(e => isToday(new Date(e.start_date)));
  const upcomingEvents = typedEvents.filter(e => isFuture(new Date(e.start_date)));
  const pastEvents = typedEvents.filter(e => isPast(new Date(e.start_date)));

  const typeColors: Record<string, string> = { holiday: "bg-red-100 text-red-800", exam: "bg-purple-100 text-purple-800", meeting: "bg-blue-100 text-blue-800", event: "bg-green-100 text-green-800", deadline: "bg-orange-100 text-orange-800", other: "bg-gray-100 text-gray-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Calendar" description="View school events" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Events</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{upcomingEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Past</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{pastEvents.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Events</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Type</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{format(new Date(e.start_date), "MMM d, yyyy")} {!e.is_all_day && format(new Date(e.start_date), "h:mm a")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{e.title}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={typeColors[e.event_type || "other"] || ""}>{e.event_type || "event"}</Badge></TableCell>
                    <TableCell>{e.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => deleteEvent.mutate(e.id)} sx={{ color: 'error.main' }}>
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No events</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
