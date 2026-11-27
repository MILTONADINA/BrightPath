/**
 * Teacher Assignments Page
 * View, create, and manage assignments for classes
 */

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  useTeacherAssignments,
  useCloseAssignment,
  useDeleteAssignment,
} from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { ErrorState } from '@/components/shared/ErrorState';
import { AssignmentCard } from "./AssignmentCard";
import {
  PublishConfirmDialog,
  type PublishTarget,
} from "@/components/lms/assignment-journey/PublishConfirmDialog";

export default function TeacherAssignments() {
  const navigate = useNavigate();
  useAuth();
  const [statusFilter, setStatusFilter] = useState<AssignmentStatus | "all">("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: assignments, isLoading, error, refetch } = useTeacherAssignments({
    status: statusFilter === "all" ? undefined : statusFilter,
    courseId: courseFilter === "all" ? undefined : courseFilter,
  });

  const queryClient = useQueryClient();
  // Feature 64 US-64.1: publishing goes through the versioned confirm dialog (audience + school-local due).
  const [publishTarget, setPublishTarget] = useState<PublishTarget | null>(null);
  const closeAssignment = useCloseAssignment();
  const deleteAssignment = useDeleteAssignment();

  const uniqueCourses = [
    ...new Map(
      assignments?.map((a) => [a.course?.id, a.course]) || []
    ).values(),
  ].filter(Boolean);

  const stats = {
    total: assignments?.length || 0,
    draft: assignments?.filter((a) => a.status === "draft").length || 0,
    published: assignments?.filter((a) => a.status === "published").length || 0,
    closed: assignments?.filter((a) => a.status === "closed").length || 0,
  };

  // A never-published (draft) row has seen version 0; a stale value is refused by the server (409).
  const handlePublish = (id: string) => {
    const row = assignments?.find((a) => a.id === id);
    if (!row) return;
    setPublishTarget({
      id: row.id,
      title: row.title,
      className: row.class?.name ?? null,
      dueAt: row.due_date ?? null,
      knownVersion: 0,
    });
  };

  const handleClose = (id: string) => {
    closeAssignment.mutate(id);
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deleteAssignment.mutate(deleteId, { onSuccess: () => { setDeleteId(null); } });
  };

  // INV-TRUTH-001: a failed assignments read is unavailable, not four zero KPIs.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); }} />;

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
        actions={
          <Button onClick={() => { void navigate("/teacher/assignments/new"); }}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Create Assignment
          </Button>
        }
      />

      {/* Stats Overview */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Drafts</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.secondary' }}>{stats.draft}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Published</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{stats.published}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Closed</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.closed}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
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

      {/* Assignments List */}
      {assignments && assignments.length > 0 ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {assignments.map((assignment) => (
            <AssignmentCard
              key={assignment.id}
              assignment={assignment}
              onPublish={handlePublish}
              onClose={handleClose}
              onDelete={(id) => setDeleteId(id)}
            />
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>No assignments found</Box>
            <Button onClick={() => { void navigate("/teacher/assignments/new"); }}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Create Your First Assignment
            </Button>
          </CardContent>
        </Card>
      )}

      <PublishConfirmDialog
        open={publishTarget !== null}
        target={publishTarget}
        onClose={() => setPublishTarget(null)}
        onPublished={() => {
          void queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
        }}
      />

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
              color="error"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
