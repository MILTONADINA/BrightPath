/**
 * Student Assignments Page
 * Lists all assignments for the student with submission status and actions
 */

import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import FilterListIcon from "@mui/icons-material/FilterList";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { isPast } from "date-fns";
import { studentPortalService } from "@/lib/api/student-portal";
import { useAuth } from "@/contexts/AuthContext";
import { useStudentAssignmentsHook } from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Box from "@mui/material/Box";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StudentAssignmentStatsCards } from "./StudentAssignmentStatsCards";
import { StudentAssignmentCard } from "./StudentAssignmentCard";

export default function StudentAssignments() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [filter, setFilter] = useState<"all" | "pending" | "submitted" | "graded">("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  // Get student ID from profile
  const {
    data: studentData,
    isLoading: studentLoading,
    error: profileError,
    refetch: refetchProfile,
  } = useQuery({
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
    error: assignmentsError,
    refetch: refetchAssignments,
  } = useStudentAssignmentsHook(studentId);

  const isLoading = studentLoading || assignmentsLoading;

  // Filter assignments
  const filteredAssignments = assignments
    ?.filter((assignment) => {
      if (filter === "pending") {
        return !assignment.my_submission || assignment.my_submission.status === "not_started" || assignment.my_submission.status === "in_progress";
      }
      if (filter === "submitted") {
        return assignment.my_submission?.status === "submitted" || assignment.my_submission?.status === "late";
      }
      if (filter === "graded") {
        return assignment.my_submission?.status === "graded" || assignment.my_submission?.status === "returned";
      }
      return true;
    })
    .filter((assignment) => {
      if (courseFilter !== "all") return assignment.course_id === courseFilter;
      return true;
    });

  // Get unique courses for filter
  const uniqueCourses = [
    ...new Map(assignments?.map((a) => [a.course?.id, a.course]) || []).values(),
  ].filter(Boolean);

  // Calculate stats
  const stats = {
    total: assignments?.length || 0,
    pending: assignments?.filter((a) => !a.my_submission || a.my_submission.status === "not_started" || a.my_submission.status === "in_progress").length || 0,
    submitted: assignments?.filter((a) => a.my_submission?.status === "submitted" || a.my_submission?.status === "late").length || 0,
    graded: assignments?.filter((a) => a.my_submission?.status === "graded" || a.my_submission?.status === "returned").length || 0,
    overdue: assignments?.filter((a) => isPast(new Date(a.due_date ?? 0)) && (!a.my_submission || a.my_submission.status === "not_started" || a.my_submission.status === "in_progress")).length || 0,
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const readError = profileError || assignmentsError;
  // INV-TRUTH-001: failed profile/assignment reads are not a missing student,
  // zero assignment KPIs, or a genuinely empty assignment list.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="My Assignments" description="View and submit your homework and assignments" />
        <ErrorState error={readError}
          retry={() => void Promise.all([refetchProfile(), refetchAssignments()])} />
      </Box>
    );
  }

  if (!studentId) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="My Assignments" description="View and submit your homework and assignments" />
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>Student profile not found</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              This account may not be linked to a student profile. Please contact your administrator.
            </Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="My Assignments" description="View and submit your homework and assignments" />

      <StudentAssignmentStatsCards stats={stats} />

      {/* Filters */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList>
            <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
            <TabsTrigger value="submitted">Submitted ({stats.submitted})</TabsTrigger>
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
              <SelectItem key={course?.id} value={course?.id || ""}>{course?.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Box>

      {/* Assignments List */}
      {filteredAssignments && filteredAssignments.length > 0 ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {filteredAssignments.map((assignment) => (
            <StudentAssignmentCard key={assignment.id} assignment={assignment} onNavigate={(path: string) => { void navigate(path); /* void: router navigation does not reject unhandled */ }} />
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {filter === "all" ? "No assignments found" : `No ${filter} assignments`}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
