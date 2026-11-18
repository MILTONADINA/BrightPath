/**
 * Event Attendees
 * View and manage event attendance
 *
 * Calendar events keep their existing behaviour. Alumni events (feature 46,
 * spec "Operator list host") read ONLY the alumni event operations and expose
 * no mark-attendance-from-registration action: check-in evidence and the
 * attendance decision are separate steps inside AlumniEventOperationsView.
 */

import { useState } from "react";

import EventIcon from "@mui/icons-material/Event";
import GroupIcon from "@mui/icons-material/Group";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEventAttendees, useEventStatistics, useMarkEventAttendance } from "@/hooks/queries/useEvents";
import type { EventAttendeeView, EventStatistics } from "@/lib/api/events";
import { AlumniEventOperatorView } from "./alumni-event-ops/AlumniEventOperatorView";

import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { AlumniEventOperationsView } from "@/pages/alumni/events/operations/AlumniEventOperationsView";

type EventKind = "calendar" | "alumni";

const EMPTY_STATS: EventStatistics = { totalInvited: 0, attending: 0, declined: 0, checkedIn: 0 };

export default function EventAttendeesPage() {

  const [eventId, setEventId] = useState("");
  const [eventKind, setEventKind] = useState<EventKind>("calendar");
  // Alumni events never touch the calendar reads (empty id keeps them disabled).
  const calendarEventId = eventKind === "calendar" ? eventId : "";

  const { data: attendees, isLoading: attendeesLoading, error: attendeesError, refetch: refetchAttendees } = useEventAttendees(calendarEventId);
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useEventStatistics(calendarEventId);
  const markAttendance = useMarkEventAttendance();
  const isLoading = attendeesLoading || statsLoading;

  const typedAttendees: EventAttendeeView[] = Array.isArray(attendees) ? attendees : [];
  const typedStats: EventStatistics = stats && !Array.isArray(stats) ? stats : EMPTY_STATS;

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { attending: "success", maybe: "warning", declined: "destructive", pending: "outline" };

  const handleMarkAttendance = (attendeeId: string, attended: boolean) => {
    markAttendance.mutate({ attendeeId, attended });
  };

  const readError = attendeesError ?? statsError;
  // INV-TRUTH-001: a failed attendee/statistics read is not a zeroed event or
  // proof that nobody was invited, attended, declined, or checked in.
  if (calendarEventId && readError) {
    return <ErrorState error={readError} title="Failed to load event attendance"
      retry={() => void Promise.all([refetchAttendees(), refetchStats()])} />;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Event Attendees" description="View and manage event attendance" />

      <ToggleButtonGroup exclusive value={eventKind} aria-label="Event type"
        onChange={(_, kind: EventKind | null) => { if (kind) setEventKind(kind); }}>
        <ToggleButton value="calendar" sx={{ minHeight: 48 }}>School calendar event</ToggleButton>
        <ToggleButton value="alumni" sx={{ minHeight: 48 }}>Alumni event</ToggleButton>
      </ToggleButtonGroup>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Event ID</Label>
        <Input value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="Enter event ID to view attendees..." />
      </Box>

      {eventKind === "alumni" && eventId && <AlumniEventOperationsView eventId={eventId} />}

      {calendarEventId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
      )}

      {calendarEventId && !isLoading && (
        <>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invited</CardTitle>
                <GroupIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalInvited || typedAttendees.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Attending</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.attending || typedAttendees.filter(a => a.rsvp_status === "attending").length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Declined</CardTitle>
                <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.declined || typedAttendees.filter(a => a.rsvp_status === "declined").length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Checked In</CardTitle>
                <EventIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.checkedIn || typedAttendees.filter(a => a.attended).length}</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Attendees</CardTitle><CardDescription>{typedAttendees.length} people</CardDescription></CardHeader>
            <CardContent>
              {typedAttendees.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead sx={{ textAlign: 'center' }}>RSVP</TableHead><TableHead sx={{ textAlign: 'center' }}>Attended</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAttendees.map((attendee) => (
                      <TableRow key={attendee.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{attendee.name || "Name unavailable"}</TableCell>
                        <TableCell>{attendee.email || "Email unavailable"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[attendee.rsvp_status] || "outline"}>{attendee.rsvp_status}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{attendee.attended ? <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', display: 'inline' }} /> : <CancelIcon sx={{ height: 20, width: 20, color: 'text.disabled', display: 'inline' }} />}</TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          <Button size="sm" variant="ghost" onClick={() => handleMarkAttendance(attendee.id, !attendee.attended)} disabled={markAttendance.isPending}>
                            {attendee.attended ? "Uncheck" : "Check In"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><GroupIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No attendees</p></Box>)}
            </CardContent>
          </Card>
        </>
      )}

      {!eventId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <EventIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Event ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter an event ID above to view attendees.</Box>
          </CardContent>
        </Card>
      )}

      {/* Feature 48 (US-48.5..US-48.9): separate, capability-gated alumni event
          operations. Absent unless the caller holds an event-operation capability. */}
      <AlumniEventOperatorView />
    </Box>
  );
}
