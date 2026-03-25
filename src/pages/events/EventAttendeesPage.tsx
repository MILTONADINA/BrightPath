/**
 * Event Attendees
 * View and manage event attendance
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import EventIcon from "@mui/icons-material/Event";
import GroupIcon from "@mui/icons-material/Group";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEventAttendees, useEventStatistics, useMarkEventAttendance } from "@/hooks/queries/useEvents";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Attendee { id: string; name: string; email: string; rsvp_status: string; attended?: boolean; checked_in_at?: string; }
interface EventStats { totalInvited: number; attending: number; declined: number; checkedIn: number; }

export default function EventAttendeesPage() {
  const { t } = useTranslation('pages');
  const [eventId, setEventId] = useState("");

  const { data: attendees, isLoading, error: attendeesError } = useEventAttendees(eventId);
  const { data: stats, error: statsError } = useEventStatistics(eventId);
  const markAttendance = useMarkEventAttendance();

  const typedAttendees = (attendees || []) as unknown as Attendee[];
  const typedStats = (stats || { totalInvited: 0, attending: 0, declined: 0, checkedIn: 0 }) as EventStats;

  const statusColors: Record<string, string> = { attending: "bg-green-100 text-green-800", maybe: "bg-yellow-100 text-yellow-800", declined: "bg-red-100 text-red-800", pending: "bg-gray-100 text-gray-800" };

  const handleMarkAttendance = (attendeeId: string, attended: boolean) => {
    markAttendance.mutate({ attendeeId, attended });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Event Attendees" description="View and manage event attendance" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Event ID</Label>
        <Input value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="Enter event ID to view attendees..." />
      </Box>

      {eventId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>
      )}

      {eventId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
                        <TableCell sx={{ fontWeight: 500 }}>{attendee.name}</TableCell>
                        <TableCell>{attendee.email}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[attendee.rsvp_status] || ""}>{attendee.rsvp_status}</Badge></TableCell>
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
    </Box>
  );
}
