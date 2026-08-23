/**
 * Extra Curricular Manager
 * Manage student activities and participation
 */

import ExtensionIcon from "@mui/icons-material/Extension";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import EventIcon from "@mui/icons-material/Event";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useActivities, useActivitySessions, useActivitiesStats } from "@/hooks/useExtraCurricular";
import { formatDbDate } from "@/lib/db-calendar-date";

import Box from "@mui/material/Box";

interface Activity { id: string; name: string; description?: string; category: string; status: string; schedule?: string; location?: string; _count?: { activity_participation: number; activity_sessions: number }; }
interface Session { id: string; session_date: string; start_time?: string; end_time?: string; location?: string; status: string; extra_curricular_activities?: { name: string }; }
interface Stats { totalActivities: number; activeActivities: number; totalParticipation: number; totalSessions: number; upcomingSessions: number; }

export default function ExtraCurricularManager() {
  const { data: activities, isLoading, error, refetch } = useActivities();
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError, refetch: refetchSessions } = useActivitySessions({ upcoming: true });
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useActivitiesStats();

  if (isLoading || sessionsLoading || statsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const readError = error ?? sessionsError ?? statsError;
  if (readError) {
    // INV-TRUTH-001: rejected activity/session/stat reads are unknown, not empty tabs or zero KPIs.
    return (
      <ErrorState
        error={readError}
        title="Extra-curricular data unavailable"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetch(), refetchSessions(), refetchStats()])}
      />
    );
  }
  const typedActivities = (activities || []) as unknown as Activity[];
  const typedSessions = (sessions || []) as unknown as Session[];
  const typedStats = (stats || { totalActivities: 0, activeActivities: 0, totalParticipation: 0, totalSessions: 0, upcomingSessions: 0 }) as Stats;

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", inactive: "outline", cancelled: "destructive", scheduled: "secondary", completed: "outline" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Extra-Curricular Manager" description="Manage student activities and clubs" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Activities</CardTitle>
            <ExtensionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalActivities || typedActivities.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.activeActivities || typedActivities.filter(a => a.status === "active").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Participants</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.totalParticipation || typedActivities.reduce((s, a) => s + (a._count?.activity_participation || 0), 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sessions</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedStats.totalSessions || typedActivities.reduce((s, a) => s + (a._count?.activity_sessions || 0), 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{typedStats.upcomingSessions || typedSessions.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="activities" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="activities">Activities</TabsTrigger><TabsTrigger value="sessions">Upcoming Sessions</TabsTrigger></TabsList>

        <TabsContent value="activities">
          <Card>
            <CardHeader><CardTitle>Activities</CardTitle><CardDescription>{typedActivities.length} activities</CardDescription></CardHeader>
            <CardContent>
              {typedActivities.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Schedule</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Participants</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedActivities.map((activity) => (
                      <TableRow key={activity.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{activity.name}</TableCell>
                        <TableCell><Badge variant="outline">{activity.category}</Badge></TableCell>
                        <TableCell>{activity.schedule || "-"}</TableCell>
                        <TableCell>{activity.location || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{activity._count?.activity_participation || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[activity.status] || "outline"}>{activity.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><ExtensionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No activities</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Upcoming Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Activity</TableHead><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.map((session) => (
                      <TableRow key={session.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{session.extra_curricular_activities?.name || "-"}</TableCell>
                        <TableCell>{formatDbDate(session.session_date, "MMM d, yyyy")}</TableCell>
                        <TableCell>{session.start_time ? `${session.start_time} - ${session.end_time || ""}` : "-"}</TableCell>
                        <TableCell>{session.location || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[session.status] || "outline"}>{session.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EventIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No upcoming sessions</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
