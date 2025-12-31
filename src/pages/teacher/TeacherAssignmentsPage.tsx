/**
 * Teacher Assignments Page
 * View, create, and manage assignments for classes
 */

import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import LockIcon from "@mui/icons-material/Lock";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import {
  useTeacherAssignments,
  usePublishAssignment,
  useCloseAssignment,
  useDeleteAssignment,
} from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AssignmentStatus } from "@/types/database";

export default function TeacherAssignments() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [statusFilter, setStatusFilter] = useState<AssignmentStatus | "all">(
    "all"
  );
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Fetch assignments
  const { data: assignments, isLoading } = useTeacherAssignments({
    status: statusFilter === "all" ? undefined : statusFilter,
    courseId: courseFilter === "all" ? undefined : courseFilter,
  });

  // Mutations
  const publishAssignment = usePublishAssignment();
  const closeAssignment = useCloseAssignment();
  const deleteAssignment = useDeleteAssignment();

  // Get unique courses for filter
  const uniqueCourses = [
    ...new Map(
      assignments?.map((a) => [a.course?.id, a.course]) || []
    ).values(),
  ].filter(Boolean);

  // Calculate stats
  const stats = {
    total: assignments?.length || 0,
    draft: assignments?.filter((a) => a.status === "draft").length || 0,
    published: assignments?.filter((a) => a.status === "published").length || 0,
    closed: assignments?.filter((a) => a.status === "closed").length || 0,
  };

  const getStatusBadge = (status: AssignmentStatus) => {
    switch (status) {
      case "draft":
        return <Badge variant="outline">Draft</Badge>;
      case "published":
        return (
          <Badge variant="default" className="bg-green-500">
            Published
          </Badge>
        );
      case "closed":
        return <Badge variant="secondary">Closed</Badge>;
      case "archived":
        return <Badge variant="secondary">Archived</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handlePublish = async (id: string) => {
    await publishAssignment.mutateAsync(id);
  };

  const handleClose = async (id: string) => {
    await closeAssignment.mutateAsync(id);
  };

  const handleDelete = async () => {
    if (deleteId) {
      await deleteAssignment.mutateAsync(deleteId);
      setDeleteId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        description="Create and manage homework assignments for your classes"
        action={
          <Button onClick={() => navigate("/teacher/assignments/new")}>
            <AddIcon className="h-4 w-4 mr-2" />
            Create Assignment
          </Button>
        }
      />

      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Drafts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">
              {stats.draft}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {stats.published}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Closed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.closed}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-center">
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="draft">Drafts</TabsTrigger>
            <TabsTrigger value="published">Published</TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
          </TabsList>
        </Tabs>

        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Filter by course" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Courses</SelectItem>
            {uniqueCourses.map((course) => (
              <SelectItem key={course?.id} value={course?.id || ""}>
                {course?.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Assignments Table/List */}
      {assignments && assignments.length > 0 ? (
        <div className="space-y-4">
          {assignments.map((assignment) => (
            <Card
              key={assignment.id}
              className="hover:bg-accent/30 transition-colors"
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <DescriptionIcon className="h-4 w-4 text-primary shrink-0" />
                      <h3 className="font-semibold truncate">
                        {assignment.title}
                      </h3>
                      {getStatusBadge(assignment.status)}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MenuBookIcon className="h-3 w-3" />
                        {assignment.course?.name}
                      </span>
                      <span>{assignment.class_section?.name}</span>
                      <span className="flex items-center gap-1">
                        <CalendarTodayIcon className="h-3 w-3" />
                        Due:{" "}
                        {format(new Date(assignment.due_date), "MMM d, yyyy")}
                      </span>
                      <span>{assignment.total_points} points</span>
                    </div>

                    {assignment.submission_count !== undefined && (
                      <div className="mt-2 flex items-center gap-4 text-sm">
                        <span className="flex items-center gap-1">
                          <PeopleIcon className="h-3 w-3" />
                          {assignment.submission_count} submissions
                        </span>
                        <span className="flex items-center gap-1">
                          <CheckCircleIcon className="h-3 w-3 text-green-500" />
                          {assignment.graded_count} graded
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        navigate(
                          `/teacher/assignments/${assignment.id}/submissions`
                        )
                      }
                    >
                      <PeopleIcon className="h-4 w-4 mr-1" />
                      Submissions
                    </Button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost">
                          <MoreVertIcon className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() =>
                            navigate(`/teacher/assignments/${assignment.id}`)
                          }
                        >
                          <VisibilityIcon className="h-4 w-4 mr-2" />
                          View Details
                        </DropdownMenuItem>
                        {assignment.status === "draft" && (
                          <>
                            <DropdownMenuItem
                              onClick={() =>
                                navigate(
                                  `/teacher/assignments/${assignment.id}/edit`
                                )
                              }
                            >
                              <EditIcon className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handlePublish(assignment.id)}
                            >
                              <SendIcon className="h-4 w-4 mr-2" />
                              Publish
                            </DropdownMenuItem>
                          </>
                        )}
                        {assignment.status === "published" && (
                          <DropdownMenuItem
                            onClick={() => handleClose(assignment.id)}
                          >
                            <LockIcon className="h-4 w-4 mr-2" />
                            Close
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => setDeleteId(assignment.id)}
                        >
                          <DeleteIcon className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground mb-4">No assignments found</p>
            <Button onClick={() => navigate("/teacher/assignments/new")}>
              <AddIcon className="h-4 w-4 mr-2" />
              Create Your First Assignment
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Assignment?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. All submissions and grades for this
              assignment will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
