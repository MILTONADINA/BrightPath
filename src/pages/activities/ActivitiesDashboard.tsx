/**
 * Activities Dashboard
 * View and manage extra-curricular activities
 */

import SportsIcon from "@mui/icons-material/Sports";
import { ErrorState } from "@/components/shared/ErrorState";
import GroupsIcon from "@mui/icons-material/Groups";
import PersonIcon from "@mui/icons-material/Person";
import EventIcon from "@mui/icons-material/Event";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useActivities } from "@/hooks/useActivities";
import { useTranslation } from "react-i18next";

interface Activity { id: string; activity_name: string; activity_type?: string; status?: string; max_participants?: number; location?: string; _count?: { activity_participation: number }; }

export default function ActivitiesDashboard() {
  const { t } = useTranslation('pages');
  const { data: activities, isLoading, error: activitiesError } = useActivities();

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
  const typedActivities = (activities || []) as Activity[];
  const active = typedActivities.filter(a => a.status === "active");
  const sports = typedActivities.filter(a => a.activity_type === "sport");
  const clubs = typedActivities.filter(a => a.activity_type === "club");
  const totalParticipants = typedActivities.reduce((s, a) => s + (a._count?.activity_participation || 0), 0);

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", completed: "bg-blue-100 text-blue-800" };
  const typeColors: Record<string, string> = { sport: "bg-blue-100 text-blue-800", club: "bg-purple-100 text-purple-800", art: "bg-pink-100 text-pink-800", music: "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Activities Dashboard" description="View and manage extra-curricular activities" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Activities</CardTitle>
            <EventIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedActivities.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <GroupsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sports</CardTitle>
            <SportsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{sports.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Participants</CardTitle>
            <PersonIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{totalParticipants}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Activities</CardTitle><CardDescription>{typedActivities.length} activities</CardDescription></CardHeader>
        <CardContent>
          {typedActivities.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedActivities.slice(0, 25).map((act) => (
                  <TableRow key={act.id}>
                    <TableCell className="font-medium">{act.activity_name}</TableCell>
                    <TableCell><Badge className={typeColors[act.activity_type || ""] || ""}>{act.activity_type || "Other"}</Badge></TableCell>
                    <TableCell>{act.location || "-"}</TableCell>
                    <TableCell className="text-center">{act.max_participants || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[act.status || ""] || ""}>{act.status || "active"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><SportsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No activities</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
