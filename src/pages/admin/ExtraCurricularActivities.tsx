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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useActivities,
  useCreateActivity,
  useActivitiesStats,
} from "@/hooks/useExtraCurricular";
import { useTranslation } from "react-i18next";

const categoryOptions = [
  { value: "all", label: "All Categories" },
  { value: "sports", label: "Sports" },
  { value: "arts", label: "Arts & Music" },
  { value: "academic", label: "Academic" },
  { value: "service", label: "Community Service" },
  { value: "technology", label: "Technology" },
];

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  inactive: "bg-gray-100 text-gray-800",
  suspended: "bg-red-100 text-red-800",
};

export default function ExtraCurricularActivities() {
  const { t } = useTranslation('pages');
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

  const { data: activities, isLoading, error: activitiesError } = useActivities(
    category !== "all" ? { category } : undefined
  );
  const { data: stats, error: statsError } = useActivitiesStats();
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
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
  return (
    <div className="space-y-6">
      <PageHeader
        title="Extra-Curricular Activities"
        description="Manage clubs, sports, and student activities"
      >
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon className="h-4 w-4 mr-2" />
          New Activity
        </Button>
      </PageHeader>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Activities</CardTitle>
            <SportsEsportsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalActivities || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <SportsEsportsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {stats?.activeActivities || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Participants</CardTitle>
            <GroupsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalParticipation || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming Sessions</CardTitle>
            <EventIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.upcomingSessions || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[180px]">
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
      </div>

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
                  <TableHead className="text-center">Participants</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activities.map((activity) => (
                  <TableRow key={activity.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{activity.name}</div>
                        {activity.description && (
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {activity.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="capitalize">{activity.category}</TableCell>
                    <TableCell>{activity.schedule || "-"}</TableCell>
                    <TableCell>{activity.location || "-"}</TableCell>
                    <TableCell className="text-center">
                      {activity._count?.activity_participation || 0}
                      {activity.max_participants && (
                        <span className="text-muted-foreground">
                          /{activity.max_participants}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge className={statusColors[activity.status] || ""}>
                        {activity.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <SportsEsportsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No activities found</p>
              <p className="text-sm mt-2">Create your first activity to get started</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Activity</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Activity Name</Label>
              <Input
                id="name"
                value={newActivity.name}
                onChange={(e) =>
                  setNewActivity({ ...newActivity, name: e.target.value })
                }
                placeholder="e.g., Basketball Club"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select
                value={newActivity.category}
                onValueChange={(value) =>
                  setNewActivity({ ...newActivity, category: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.slice(1).map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newActivity.description}
                onChange={(e) =>
                  setNewActivity({ ...newActivity, description: e.target.value })
                }
                placeholder="Describe the activity..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="schedule">Schedule</Label>
                <Input
                  id="schedule"
                  value={newActivity.schedule}
                  onChange={(e) =>
                    setNewActivity({ ...newActivity, schedule: e.target.value })
                  }
                  placeholder="e.g., Mon & Wed 3-5pm"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={newActivity.location}
                  onChange={(e) =>
                    setNewActivity({ ...newActivity, location: e.target.value })
                  }
                  placeholder="e.g., Sports Hall"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="max">Max Participants</Label>
              <Input
                id="max"
                type="number"
                value={newActivity.max_participants}
                onChange={(e) =>
                  setNewActivity({
                    ...newActivity,
                    max_participants: parseInt(e.target.value) || 30,
                  })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={!newActivity.name || createActivity.isPending}>
              {createActivity.isPending ? "Creating..." : "Create Activity"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
