/**
 * Activities Dashboard
 * View and manage extra-curricular activities
 */

import { useState } from "react";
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
import { useActivities, useActivitiesStats } from "@/hooks/useActivities";
import { ActivityRegisterControls } from "@/pages/admin/ActivityRegisterControls";

import Box from "@mui/material/Box";

interface Activity { id: string; activity_name: string; activity_type?: string; status?: string; max_members?: number; location?: string; _count?: { activity_participation: number }; }

export default function ActivitiesDashboard() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const activitiesQuery = useActivities({
    page,
    limit: 25,
    search: search || undefined,
    category: category || undefined,
  });
  const statsQuery = useActivitiesStats();
  const { data: activitiesPage } = activitiesQuery;
  const isLoading = activitiesQuery.isLoading || statsQuery.isLoading;
  const error = activitiesQuery.error || statsQuery.error;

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
        retry={() => void Promise.all([activitiesQuery.refetch(), statsQuery.refetch()])}
      />
    );
  }
  const typedActivities = (activitiesPage?.data || []) as Activity[];
  const stats = statsQuery.data;
  const sports = stats?.activitiesByType
    .filter((row) => row.activity_type === "sport" || row.activity_type === "sports")
    .reduce((total, row) => total + row._count, 0) ?? 0;

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", inactive: "outline", completed: "secondary" };
  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { sport: "secondary", club: "secondary", art: "secondary", music: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Activities Dashboard" description="View and manage extra-curricular activities" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Activities</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalActivities ?? 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <GroupsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.activeActivities ?? 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sports</CardTitle>
            <SportsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{sports}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Participants</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.totalParticipation ?? 0}</Box></CardContent>
        </Card>
      </Box>

      <ActivityRegisterControls
        search={search}
        category={category}
        meta={activitiesPage?.meta}
        onSearchChange={(value) => { setSearch(value); setPage(1); }}
        onCategoryChange={(value) => { setCategory(value); setPage(1); }}
        onPageChange={setPage}
      />

      <Card>
        <CardHeader><CardTitle>Activities</CardTitle><CardDescription>{typedActivities.length} of {activitiesPage?.meta.total ?? 0} matching activities</CardDescription></CardHeader>
        <CardContent>
          {typedActivities.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedActivities.map((act) => (
                  <TableRow key={act.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{act.activity_name}</TableCell>
                    <TableCell><Badge variant={typeColors[act.activity_type || ""]}>{act.activity_type || "Other"}</Badge></TableCell>
                    <TableCell>{act.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{act.max_members || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[act.status || ""]}>{act.status || "active"}</Badge></TableCell>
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
