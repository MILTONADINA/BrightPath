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
import { studentPortalService } from "@/lib/api/student-portal";
import { useAuth } from "@/contexts/AuthContext";
import { useStudentAssignmentsHook } from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";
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
      return studentPortalService.getStudentProfile(profile.id);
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
            className="hover:bg-yellow-600" sx={{ bgcolor: 'warning.main' }}
          >
            Submitted Late
          </Badge>
        );
      case "graded":
        return (
          <Badge variant="default" className="hover:bg-green-600" sx={{ bgcolor: 'success.main' }}>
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
        <Box component="span" sx={{ color: 'error.main', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <ErrorIcon sx={{ height: 12, width: 12 }} />
          Overdue by {formatDistanceToNow(date)}
        </Box>
      );
    }

    if (isUpcoming) {
      const hoursLeft = (date.getTime() - Date.now()) / (1000 * 60 * 60);
      if (hoursLeft < 24) {
        return (
          <Box component="span" sx={{ color: 'warning.main', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <AccessTimeIcon sx={{ height: 12, width: 12 }} />
            Due in {formatDistanceToNow(date)}
          </Box>
        );
      }
    }

    return (
      <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
        Due {format(date, "MMM d, yyyy 'at' h:mm a")}
      </Box>
    );
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Assignments"
          description="View and submit your homework and assignments"
        />
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'error.main', opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Failed to load assignments. Please try again.
            </Box>
            <Button
              variant="outline"
              sx={{ mt: 2 }}
              onClick={() => window.location.reload()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      </Box>
    );
  }

  if (!studentId) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Assignments"
          description="View and submit your homework and assignments"
        />
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
              Student profile not found
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              This account may not be linked to a student profile. Please
              contact your administrator.
            </Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Assignments"
        description="View and submit your homework and assignments"
      />

      {/* Stats Overview */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Assignments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>

        <Card className={stats.overdue > 0 ? "border-destructive" : ""}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.pending}</Box>
            {stats.overdue > 0 && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', mt: 0.5 }}>
                {stats.overdue} overdue
              </Box>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.submitted}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Graded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.graded}</Box>
            {stats.total > 0 && (
              <Progress
                value={(stats.graded / stats.total) * 100}
                sx={{ mt: 1, height: 4 }}
              />
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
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
          <SelectTrigger sx={{ width: '200px' }}>
            <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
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
      {filteredAssignments && filteredAssignments.length > 0 ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {filteredAssignments.map((assignment) => (
            <Card
              key={assignment.id}
              className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }}
              onClick={() => navigate(`/student/assignments/${assignment.id}`)}
            >
              <CardContent sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                      <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main', flexShrink: 0 }} />
                      <Box component="h3" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {assignment.title}
                      </Box>
                      {getStatusBadge(assignment)}
                    </Box>

                    <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <MenuBookIcon sx={{ height: 12, width: 12 }} />
                        {assignment.course?.name || "Unknown Course"}
                      </Box>
                      <span>{assignment.class_section?.name}</span>
                      <span>{assignment.total_points} points</span>
                    </Box>

                    <Box sx={{ mt: 1 }}>
                      {getDueDateDisplay(assignment.due_date)}
                    </Box>

                    {assignment.my_submission?.score !== null &&
                      assignment.my_submission?.score !== undefined && (
                        <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Badge variant="outline" sx={{ bgcolor: 'success.light' }}>
                            Score: {assignment.my_submission.score}/
                            {assignment.total_points}
                            {assignment.my_submission.grade &&
                              ` (${assignment.my_submission.grade})`}
                          </Badge>
                        </Box>
                      )}
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                    {(!assignment.my_submission ||
                      assignment.my_submission.status === "not_started" ||
                      assignment.my_submission.status === "in_progress" ||
                      assignment.my_submission.status === "returned") && (
                      <Button size="sm">
                        <UploadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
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
                        <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        View Feedback
                      </Button>
                    )}
                    <ChevronRightIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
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
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {filter === "all"
                ? "No assignments found"
                : `No ${filter} assignments`}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
