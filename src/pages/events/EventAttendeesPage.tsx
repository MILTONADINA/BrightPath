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
    <div className="space-y-6">
      <PageHeader title="Event Attendees" description="View and manage event attendance" />

      <div className="space-y-2 max-w-md">
        <Label>Event ID</Label>
        <Input value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="Enter event ID to view attendees..." />
      </div>

      {eventId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {eventId && !isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Invited</CardTitle>
                <GroupIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedStats.totalInvited || typedAttendees.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Attending</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.attending || typedAttendees.filter(a => a.rsvp_status === "attending").length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Declined</CardTitle>
                <CancelIcon className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-red-600">{typedStats.declined || typedAttendees.filter(a => a.rsvp_status === "declined").length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Checked In</CardTitle>
                <EventIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.checkedIn || typedAttendees.filter(a => a.attended).length}</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Attendees</CardTitle><CardDescription>{typedAttendees.length} people</CardDescription></CardHeader>
            <CardContent>
              {typedAttendees.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead className="text-center">RSVP</TableHead><TableHead className="text-center">Attended</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAttendees.map((attendee) => (
                      <TableRow key={attendee.id}>
                        <TableCell className="font-medium">{attendee.name}</TableCell>
                        <TableCell>{attendee.email}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[attendee.rsvp_status] || ""}>{attendee.rsvp_status}</Badge></TableCell>
                        <TableCell className="text-center">{attendee.attended ? <CheckCircleIcon className="h-5 w-5 text-green-500 inline" /> : <CancelIcon className="h-5 w-5 text-gray-300 inline" />}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="ghost" onClick={() => handleMarkAttendance(attendee.id, !attendee.attended)} disabled={markAttendance.isPending}>
                            {attendee.attended ? "Uncheck" : "Check In"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><GroupIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No attendees</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      {!eventId && (
        <Card>
          <CardContent className="py-12 text-center">
            <EventIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Event ID</h3>
            <p className="text-muted-foreground">Enter an event ID above to view attendees.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
