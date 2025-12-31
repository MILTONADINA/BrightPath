/**
 * Student Assignments Page
 * Lists all assignments for the student with submission status and actions
 */

import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import FilterListIcon from "@mui/icons-material/FilterList";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import UploadIcon from "@mui/icons-material/Upload";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow, isPast, isFuture } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStudentAssignmentsHook } from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function StudentAssignments() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [filter, setFilter] = useState<
    "all" | "pending" | "submitted" | "graded"
  >("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  // Get student ID from profile
  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-profile-for-assignments", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  const studentId = studentData?.id || "";

  // Get assignments
  const {
    data: assignments,
    isLoading: assignmentsLoading,
    error,
  } = useStudentAssignmentsHook(studentId);

  const isLoading = studentLoading || assignmentsLoading;

  // Filter assignments
  const filteredAssignments = assignments
    ?.filter((assignment) => {
      // Status filter
      if (filter === "pending") {
        return (
          !assignment.my_submission ||
          assignment.my_submission.status === "not_started" ||
          assignment.my_submission.status === "in_progress"
        );
      }
      if (filter === "submitted") {
        return (
          assignment.my_submission?.status === "submitted" ||
          assignment.my_submission?.status === "late"
        );
      }
      if (filter === "graded") {
        return (
          assignment.my_submission?.status === "graded" ||
          assignment.my_submission?.status === "returned"
        );
      }
      return true;
    })
    .filter((assignment) => {
      // Course filter
      if (courseFilter !== "all") {
        return assignment.course_id === courseFilter;
      }
      return true;
    });

  // Get unique courses for filter
  const uniqueCourses = [
    ...new Map(
      assignments?.map((a) => [a.course?.id, a.course]) || []
    ).values(),
  ].filter(Boolean);

  // Calculate stats
  const stats = {
    total: assignments?.length || 0,
    pending:
      assignments?.filter(
        (a) =>
          !a.my_submission ||
          a.my_submission.status === "not_started" ||
          a.my_submission.status === "in_progress"
      ).length || 0,
    submitted:
      assignments?.filter(
        (a) =>
          a.my_submission?.status === "submitted" ||
          a.my_submission?.status === "late"
      ).length || 0,
    graded:
      assignments?.filter(
        (a) =>
          a.my_submission?.status === "graded" ||
          a.my_submission?.status === "returned"
      ).length || 0,
    overdue:
      assignments?.filter(
        (a) =>
          isPast(new Date(a.due_date)) &&
          (!a.my_submission ||
            a.my_submission.status === "not_started" ||
            a.my_submission.status === "in_progress")
      ).length || 0,
  };

  const getStatusBadge = (
    assignment: NonNullable<typeof filteredAssignments>[0] | undefined
  ) => {
    if (!assignment) return null;

    const submission = assignment.my_submission;
    const isOverdue = isPast(new Date(assignment.due_date));

    if (!submission || submission.status === "not_started") {
      if (isOverdue && !assignment.allow_late_submission) {
        return <Badge variant="destructive">Missed</Badge>;
      }
      if (isOverdue) {
        return <Badge variant="destructive">Overdue</Badge>;
      }
      return <Badge variant="outline">Not Started</Badge>;
    }

    switch (submission.status) {
      case "in_progress":
        return <Badge variant="secondary">In Progress</Badge>;
      case "submitted":
        return <Badge variant="default">Submitted</Badge>;
      case "late":
        return (
          <Badge
            variant="default"
            className="bg-yellow-500 hover:bg-yellow-600"
          >
            Submitted Late
          </Badge>
        );
      case "graded":
        return (
          <Badge variant="default" className="bg-green-500 hover:bg-green-600">
            Graded
          </Badge>
        );
      case "returned":
        return <Badge variant="secondary">Returned for Revision</Badge>;
      default:
        return <Badge variant="outline">{submission.status}</Badge>;
    }
  };

  const getDueDateDisplay = (dueDate: string) => {
    const date = new Date(dueDate);
    const isOverdue = isPast(date);
    const isUpcoming = isFuture(date);

    if (isOverdue) {
      return (
        <span className="text-destructive text-sm flex items-center gap-1">
          <ErrorIcon className="h-3 w-3" />
          Overdue by {formatDistanceToNow(date)}
        </span>
      );
    }

    if (isUpcoming) {
      const hoursLeft = (date.getTime() - Date.now()) / (1000 * 60 * 60);
      if (hoursLeft < 24) {
        return (
          <span className="text-yellow-600 text-sm flex items-center gap-1">
            <AccessTimeIcon className="h-3 w-3" />
            Due in {formatDistanceToNow(date)}
          </span>
        );
      }
    }

    return (
      <span className="text-muted-foreground text-sm flex items-center gap-1">
        <CalendarTodayIcon className="h-3 w-3" />
        Due {format(date, "MMM d, yyyy 'at' h:mm a")}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Assignments"
          description="View and submit your homework and assignments"
        />
        <Card>
          <CardContent className="py-12 text-center">
            <ErrorIcon className="h-12 w-12 mx-auto mb-4 text-destructive opacity-50" />
            <p className="text-muted-foreground">
              Failed to load assignments. Please try again.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => window.location.reload()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!studentId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Assignments"
          description="View and submit your homework and assignments"
        />
        <Card>
          <CardContent className="py-12 text-center">
            <ErrorIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground mb-4">
              Student profile not found
            </p>
            <p className="text-sm text-muted-foreground">
              This account may not be linked to a student profile. Please
              contact your administrator.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Assignments"
        description="View and submit your homework and assignments"
      />

      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Assignments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className={stats.overdue > 0 ? "border-destructive" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pending}</div>
            {stats.overdue > 0 && (
              <p className="text-xs text-destructive mt-1">
                {stats.overdue} overdue
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.submitted}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Graded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.graded}</div>
            {stats.total > 0 && (
              <Progress
                value={(stats.graded / stats.total) * 100}
                className="mt-2 h-1"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-center">
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as typeof filter)}
        >
          <TabsList>
            <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
            <TabsTrigger value="submitted">
              Submitted ({stats.submitted})
            </TabsTrigger>
            <TabsTrigger value="graded">Graded ({stats.graded})</TabsTrigger>
          </TabsList>
        </Tabs>

        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="w-[200px]">
            <FilterListIcon className="h-4 w-4 mr-2" />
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

      {/* Assignments List */}
      {filteredAssignments && filteredAssignments.length > 0 ? (
        <div className="space-y-4">
          {filteredAssignments.map((assignment) => (
            <Card
              key={assignment.id}
              className="cursor-pointer hover:bg-accent/50 transition-colors"
              onClick={() => navigate(`/student/assignments/${assignment.id}`)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <DescriptionIcon className="h-4 w-4 text-primary shrink-0" />
                      <h3 className="font-semibold truncate">
                        {assignment.title}
                      </h3>
                      {getStatusBadge(assignment)}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MenuBookIcon className="h-3 w-3" />
                        {assignment.course?.name || "Unknown Course"}
                      </span>
                      <span>{assignment.class_section?.name}</span>
                      <span>{assignment.total_points} points</span>
                    </div>

                    <div className="mt-2">
                      {getDueDateDisplay(assignment.due_date)}
                    </div>

                    {assignment.my_submission?.score !== null &&
                      assignment.my_submission?.score !== undefined && (
                        <div className="mt-2 flex items-center gap-2">
                          <Badge variant="outline" className="bg-green-50">
                            Score: {assignment.my_submission.score}/
                            {assignment.total_points}
                            {assignment.my_submission.grade &&
                              ` (${assignment.my_submission.grade})`}
                          </Badge>
                        </div>
                      )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(!assignment.my_submission ||
                      assignment.my_submission.status === "not_started" ||
                      assignment.my_submission.status === "in_progress" ||
                      assignment.my_submission.status === "returned") && (
                      <Button size="sm">
                        <UploadIcon className="h-4 w-4 mr-1" />
                        {assignment.my_submission?.status === "returned"
                          ? "Resubmit"
                          : "Submit"}
                      </Button>
                    )}
                    {assignment.my_submission?.status === "submitted" ||
                    assignment.my_submission?.status === "late" ? (
                      <Button size="sm" variant="outline">
                        View Submission
                      </Button>
                    ) : null}
                    {(assignment.my_submission?.status === "graded" ||
                      assignment.my_submission?.status === "returned") && (
                      <Button size="sm" variant="outline">
                        <CheckCircleIcon className="h-4 w-4 mr-1" />
                        View Feedback
                      </Button>
                    )}
                    <ChevronRightIcon className="h-5 w-5 text-muted-foreground" />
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
            <p className="text-muted-foreground">
              {filter === "all"
                ? "No assignments found"
                : `No ${filter} assignments`}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
