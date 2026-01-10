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
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Activity { id: string; name: string; description?: string; category: string; status: string; schedule?: string; location?: string; _count?: { activity_participation: number; activity_sessions: number }; }
interface Session { id: string; session_date: string; start_time?: string; end_time?: string; location?: string; status: string; extra_curricular_activities?: { name: string }; }
interface Stats { totalActivities: number; activeActivities: number; totalParticipation: number; totalSessions: number; upcomingSessions: number; }

export default function ExtraCurricularManager() {
  const { t } = useTranslation('pages');
  const { data: activities, isLoading, error: activitiesError } = useActivities();
  const { data: sessions, error: sessionsError } = useActivitySessions({ upcoming: true });
  const { data: stats, error: statsError } = useActivitiesStats();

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
  const typedActivities = (activities || []) as unknown as Activity[];
  const typedSessions = (sessions || []) as unknown as Session[];
  const typedStats = (stats || { totalActivities: 0, activeActivities: 0, totalParticipation: 0, totalSessions: 0, upcomingSessions: 0 }) as Stats;

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", cancelled: "bg-red-100 text-red-800", scheduled: "bg-blue-100 text-blue-800", completed: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Extra-Curricular Manager" description="Manage student activities and clubs" />

      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Activities</CardTitle>
            <ExtensionIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.totalActivities || typedActivities.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.activeActivities || typedActivities.filter(a => a.status === "active").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Participants</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.totalParticipation || typedActivities.reduce((s, a) => s + (a._count?.activity_participation || 0), 0)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sessions</CardTitle>
            <EventIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedStats.totalSessions || typedActivities.reduce((s, a) => s + (a._count?.activity_sessions || 0), 0)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming</CardTitle>
            <EventIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{typedStats.upcomingSessions || typedSessions.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="activities" className="space-y-4">
        <TabsList><TabsTrigger value="activities">Activities</TabsTrigger><TabsTrigger value="sessions">Upcoming Sessions</TabsTrigger></TabsList>

        <TabsContent value="activities">
          <Card>
            <CardHeader><CardTitle>Activities</CardTitle><CardDescription>{typedActivities.length} activities</CardDescription></CardHeader>
            <CardContent>
              {typedActivities.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Schedule</TableHead><TableHead>Location</TableHead><TableHead className="text-center">Participants</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedActivities.map((activity) => (
                      <TableRow key={activity.id}>
                        <TableCell className="font-medium">{activity.name}</TableCell>
                        <TableCell><Badge variant="outline">{activity.category}</Badge></TableCell>
                        <TableCell>{activity.schedule || "-"}</TableCell>
                        <TableCell>{activity.location || "-"}</TableCell>
                        <TableCell className="text-center">{activity._count?.activity_participation || 0}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[activity.status] || ""}>{activity.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><ExtensionIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No activities</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Upcoming Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Activity</TableHead><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Location</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.map((session) => (
                      <TableRow key={session.id}>
                        <TableCell className="font-medium">{session.extra_curricular_activities?.name || "-"}</TableCell>
                        <TableCell>{format(new Date(session.session_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{session.start_time ? `${session.start_time} - ${session.end_time || ""}` : "-"}</TableCell>
                        <TableCell>{session.location || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[session.status] || ""}>{session.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><EventIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No upcoming sessions</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
