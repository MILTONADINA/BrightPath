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
import { startOfMonth, endOfMonth } from "date-fns";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { isPastDueDay, tenantToday } from "@/lib/date/tenant-day";
import { formatDbDate } from "@/lib/db-calendar-date";

import Box from "@mui/material/Box";

interface CalendarEvent { id: string; title: string; description?: string; start_date: string; end_date?: string; event_type?: string; is_all_day?: boolean; location?: string; attendees?: unknown[] }

export default function CalendarEventsManager() {
  const now = new Date();
  const startDate = startOfMonth(now).toISOString();
  const endDate = endOfMonth(now).toISOString();
  const { data: events, isLoading, error, } = useCalendarEvents(startDate, endDate);
  const { locale } = useTenantConfig();
  const today = tenantToday(locale.timezone);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  // calendar_events.start_date is @db.Date. A day is past only after the
  // tenant's calendar rolls over; UTC midnight/browser time is not authority
  // for a school-day bucket (INV-TIME-001).
  const past = typedEvents.filter(e => isPastDueDay(e.start_date, today));
  const upcoming = typedEvents.filter(e => !isPastDueDay(e.start_date, today));
  const allDay = typedEvents.filter(e => e.is_all_day);

  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { academic: "secondary", holiday: "success", exam: "destructive", event: "secondary", meeting: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Calendar Events" description="View and manage school calendar events" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Events</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming</CardTitle>
            <TodayIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{upcoming.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Past</CardTitle>
            <EventAvailableIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{past.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>All Day</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{allDay.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Events This Month</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>All Day</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{formatDbDate(e.start_date, "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{e.title}</TableCell>
                    <TableCell><Badge variant={typeColors[e.event_type || ""] || "outline"}>{e.event_type || "event"}</Badge></TableCell>
                    <TableCell>{e.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{e.is_all_day ? "✓" : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EventIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No events this month</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
