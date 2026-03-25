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
import Box from "@mui/material/Box";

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
          <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Assignments"
        description="Create and manage homework assignments for your classes"
        action={
          <Button onClick={() => navigate("/teacher/assignments/new")}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Create Assignment
          </Button>
        }
      />

      {/* Stats Overview */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Drafts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.secondary' }}>
              {stats.draft}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {stats.published}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Closed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.closed}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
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
          <SelectTrigger sx={{ width: '200px' }}>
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
      </Box>

      {/* Assignments Table/List */}
      {assignments && assignments.length > 0 ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {assignments.map((assignment) => (
            <Card
              key={assignment.id}
              className="hover:bg-accent/30" sx={{ transition: 'color 150ms, background-color 150ms' }}
            >
              <CardContent sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                      <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main', flexShrink: 0 }} />
                      <Box component="h3" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {assignment.title}
                      </Box>
                      {getStatusBadge(assignment.status)}
                    </Box>

                    <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <MenuBookIcon sx={{ height: 12, width: 12 }} />
                        {assignment.course?.name}
                      </Box>
                      <span>{assignment.class_section?.name}</span>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                        Due:{" "}
                        {format(new Date(assignment.due_date), "MMM d, yyyy")}
                      </Box>
                      <span>{assignment.total_points} points</span>
                    </Box>

                    {assignment.submission_count !== undefined && (
                      <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem' }}>
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <PeopleIcon sx={{ height: 12, width: 12 }} />
                          {assignment.submission_count} submissions
                        </Box>
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                          {assignment.graded_count} graded
                        </Box>
                      </Box>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        navigate(
                          `/teacher/assignments/${assignment.id}/submissions`
                        )
                      }
                    >
                      <PeopleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                      Submissions
                    </Button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost">
                          <MoreVertIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() =>
                            navigate(`/teacher/assignments/${assignment.id}`)
                          }
                        >
                          <VisibilityIcon sx={{ height: 16, width: 16, mr: 1 }} />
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
                              <EditIcon sx={{ height: 16, width: 16, mr: 1 }} />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handlePublish(assignment.id)}
                            >
                              <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />
                              Publish
                            </DropdownMenuItem>
                          </>
                        )}
                        {assignment.status === "published" && (
                          <DropdownMenuItem
                            onClick={() => handleClose(assignment.id)}
                          >
                            <LockIcon sx={{ height: 16, width: 16, mr: 1 }} />
                            Close
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          sx={{ color: 'error.main' }}
                          onClick={() => setDeleteId(assignment.id)}
                        >
                          <DeleteIcon sx={{ height: 16, width: 16, mr: 1 }} />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>No assignments found</Box>
            <Button onClick={() => navigate("/teacher/assignments/new")}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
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
              className="text-destructive-foreground" sx={{ bgcolor: 'error.main' }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
