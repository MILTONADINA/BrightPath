/**
 * Extra-Curricular Activities
 * Manage school clubs, sports, and activities
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SportsEsportsIcon from "@mui/icons-material/SportsEsports";
import GroupsIcon from "@mui/icons-material/Groups";
import EventIcon from "@mui/icons-material/Event";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useActivities,
  useCreateActivity,
  useActivitiesStats,
} from "@/hooks/useExtraCurricular";
import { CreateActivityDialog } from "./CreateActivityDialog";

import Box from "@mui/material/Box";

const categoryOptions = [
  { value: "all", label: "All Categories" },
  { value: "sports", label: "Sports" },
  { value: "arts", label: "Arts & Music" },
  { value: "academic", label: "Academic" },
  { value: "service", label: "Community Service" },
  { value: "technology", label: "Technology" },
];

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  active: "success",
  inactive: "outline",
  suspended: "destructive",
};

export default function ExtraCurricularActivities() {

  const [category, setCategory] = useState("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newActivity, setNewActivity] = useState({
    name: "",
    description: "",
    category: "sports",
    schedule: "",
    location: "",
    max_participants: 30,
  });

  const { data: activities, isLoading, error, refetch } = useActivities(
    category !== "all" ? { category } : undefined
  );
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useActivitiesStats();
  const createActivity = useCreateActivity();

  const handleCreate = () => {
    createActivity.mutate(newActivity, {
      onSuccess: () => {
        setShowCreateDialog(false);
        setNewActivity({
          name: "",
          description: "",
          category: "sports",
          schedule: "",
          location: "",
          max_participants: 30,
        });
      },
    });
  };

  if (isLoading || statsLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  const readError = error ?? statsError;
  if (readError) {
    // INV-TRUTH-001: a rejected activity/stat read must not become an empty table or zero KPI set.
    return (
      <ErrorState
        error={readError}
        title="Activity data unavailable"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetch(), refetchStats()])}
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Extra-Curricular Activities"
        description="Manage clubs, sports, and student activities"
        actions={
          <Button onClick={() => setShowCreateDialog(true)}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Activity
          </Button>
        }
      />

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Activities</CardTitle>
            <SportsEsportsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalActivities || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <SportsEsportsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {stats?.activeActivities || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Participants</CardTitle>
            <GroupsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalParticipation || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming Sessions</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.upcomingSessions || 0}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger sx={{ width: '180px' }}>
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            {categoryOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Box>

      {/* Activities Table */}
      <Card>
        <CardHeader>
          <CardTitle>Activities</CardTitle>
          <CardDescription>{activities?.length || 0} activities found</CardDescription>
        </CardHeader>
        <CardContent>
          {activities && activities.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Participants</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activities.map((activity) => (
                  <TableRow key={activity.id}>
                    <TableCell>
                      <div>
                        <Box sx={{ fontWeight: 500 }}>{activity.name}</Box>
                        {activity.description && (
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                            {activity.description}
                          </Box>
                        )}
                      </div>
                    </TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{activity.category}</TableCell>
                    <TableCell>{activity.schedule || "-"}</TableCell>
                    <TableCell>{activity.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {activity._count?.activity_participation || 0}
                      {activity.max_participants && (
                        <Box component="span" sx={{ color: 'text.secondary' }}>
                          /{activity.max_participants}
                        </Box>
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={statusColors[activity.status] || "outline"}>
                        {activity.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <SportsEsportsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No activities found</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Create your first activity to get started</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CreateActivityDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        formData={newActivity}
        onFormDataChange={setNewActivity}
        onSubmit={handleCreate}
        isPending={createActivity.isPending}
        categoryOptions={categoryOptions.slice(1)}
      />
    </Box>
  );
}
