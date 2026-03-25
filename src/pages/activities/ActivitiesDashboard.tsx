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
import Box from "@mui/material/Box";

interface Activity { id: string; activity_name: string; activity_type?: string; status?: string; max_participants?: number; location?: string; _count?: { activity_participation: number }; }

export default function ActivitiesDashboard() {
  const { t } = useTranslation('pages');
  const { data: activities, isLoading, error: activitiesError } = useActivities();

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
  const typedActivities = (activities || []) as Activity[];
  const active = typedActivities.filter(a => a.status === "active");
  const sports = typedActivities.filter(a => a.activity_type === "sport");
  const clubs = typedActivities.filter(a => a.activity_type === "club");
  const totalParticipants = typedActivities.reduce((s, a) => s + (a._count?.activity_participation || 0), 0);

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", completed: "bg-blue-100 text-blue-800" };
  const typeColors: Record<string, string> = { sport: "bg-blue-100 text-blue-800", club: "bg-purple-100 text-purple-800", art: "bg-pink-100 text-pink-800", music: "bg-orange-100 text-orange-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Activities Dashboard" description="View and manage extra-curricular activities" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Activities</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedActivities.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <GroupsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sports</CardTitle>
            <SportsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{sports.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Participants</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{totalParticipants}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Activities</CardTitle><CardDescription>{typedActivities.length} activities</CardDescription></CardHeader>
        <CardContent>
          {typedActivities.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedActivities.slice(0, 25).map((act) => (
                  <TableRow key={act.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{act.activity_name}</TableCell>
                    <TableCell><Badge className={typeColors[act.activity_type || ""] || ""}>{act.activity_type || "Other"}</Badge></TableCell>
                    <TableCell>{act.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{act.max_participants || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[act.status || ""] || ""}>{act.status || "active"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SportsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No activities</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
