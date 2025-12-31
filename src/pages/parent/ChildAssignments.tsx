/**
 * Parent Child Assignments Page
 * Read-only view of assignments for parent's children
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import WarningIcon from "@mui/icons-material/Warning";
import { useNavigate } from "react-router-dom";
import { format, isPast, differenceInDays, addDays } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useParentChildAssignments } from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import type { SubmissionStatus } from "@/types/database";

interface ChildInfo {
  id: string;
  full_name: string;
  admission_number?: string;
}

export default function ChildAssignments() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "submitted" | "graded"
  >("all");

  // Get parent's linked children
  const { data: children, isLoading: loadingChildren } = useQuery({
    queryKey: ["parent-children", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("parent_student_links")
        .select(
          `
          student:students(
            id,
            admission_number,
            profile:profiles(id, full_name)
          )
        `
        )
        .eq("parent_id", user.id)
        .eq("status", "active");

      if (error) throw error;

      return data
        ?.filter((d) => d.student)
        .map((d) => {
          const student = d.student as
            | {
                id: string;
                admission_number?: string;
                profile?: { id?: string; full_name?: string };
              }
            | undefined;
          return {
            id: student?.id ?? "",
            full_name: student?.profile?.full_name || "Unknown",
            admission_number: student?.admission_number,
          };
        }) as ChildInfo[];
    },
    enabled: !!user?.id,
  });

  // Set default selected child
  useMemo(() => {
    if (children && children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  // Get assignments for selected child
  const { data: assignments, isLoading: loadingAssignments } =
    useParentChildAssignments(selectedChildId);

  const isLoading = loadingChildren || loadingAssignments;

  // Filter and group assignments
  const filteredAssignments = useMemo(() => {
    if (!assignments) return [];

    return assignments.filter((a) => {
      if (statusFilter === "all") return true;
      const submission = a.child_submission;

      if (statusFilter === "pending") {
        return (
          !submission ||
          ["not_started", "in_progress"].includes(submission.status)
        );
      }
      if (statusFilter === "submitted") {
        return (
          submission?.status === "submitted" || submission?.status === "late"
        );
      }
      if (statusFilter === "graded") {
        return (
          submission?.status === "graded" || submission?.status === "returned"
        );
      }
      return true;
    });
  }, [assignments, statusFilter]);

  // Calculate stats
  const stats = useMemo(() => {
    if (!assignments)
      return { total: 0, pending: 0, submitted: 0, graded: 0, overdue: 0 };

    return {
      total: assignments.length,
      pending: assignments.filter((a) => {
        const sub = a.child_submission;
        return (
          !sub ||
          ["not_started", "in_progress"].includes(sub.status || "not_started")
        );
      }).length,
      submitted: assignments.filter((a) => {
        const sub = a.child_submission;
        return sub?.status === "submitted" || sub?.status === "late";
      }).length,
      graded: assignments.filter((a) => {
        const sub = a.child_submission;
        return sub?.status === "graded" || sub?.status === "returned";
      }).length,
      overdue: assignments.filter((a) => {
        const sub = a.child_submission;
        const isPending =
          !sub ||
          ["not_started", "in_progress"].includes(sub.status || "not_started");
        return isPending && isPast(new Date(a.due_date));
      }).length,
    };
  }, [assignments]);

  const getStatusInfo = (
    submission:
      | {
          status: SubmissionStatus;
          score?: number | null;
          grade?: string | null;
        }
      | null
      | undefined,
    dueDate: string
  ) => {
    const isOverdue = isPast(new Date(dueDate));

    if (!submission || submission.status === "not_started") {
      if (isOverdue) {
        return {
          label: "Overdue",
          variant: "destructive" as const,
          icon: WarningIcon,
        };
      }
      return { label: "Not Started", variant: "outline" as const, icon: AccessTimeIcon };
    }

    switch (submission.status) {
      case "in_progress":
        if (isOverdue) {
          return {
            label: "Overdue (Draft)",
            variant: "destructive" as const,
            icon: WarningIcon,
          };
        }
        return {
          label: "In Progress",
          variant: "secondary" as const,
          icon: AccessTimeIcon,
        };
      case "submitted":
        return {
          label: "Submitted",
          variant: "default" as const,
          icon: CheckCircleIcon,
        };
      case "late":
        return {
          label: "Submitted Late",
          variant: "secondary" as const,
          icon: AccessTimeIcon,
        };
      case "graded":
        return {
          label: `Graded: ${submission.score}${
            submission.grade ? ` (${submission.grade})` : ""
          }`,
          variant: "default" as const,
          icon: CheckCircleIcon,
        };
      case "returned":
        return {
          label: "Needs Revision",
          variant: "secondary" as const,
          icon: WarningIcon,
        };
      default:
        return {
          label: "Unknown",
          variant: "outline" as const,
          icon: DescriptionIcon,
        };
    }
  };

  const getDueInfo = (dueDate: string) => {
    const due = new Date(dueDate);
    const now = new Date();
    const diff = differenceInDays(due, now);

    if (isPast(due)) {
      return { text: `Overdue by ${Math.abs(diff)} days`, urgent: true };
    }
    if (diff === 0) {
      return { text: "Due today", urgent: true };
    }
    if (diff === 1) {
      return { text: "Due tomorrow", urgent: true };
    }
    if (diff <= 3) {
      return { text: `Due in ${diff} days`, urgent: true };
    }
    return { text: format(due, "MMM d, yyyy"), urgent: false };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  if (!children || children.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Child's Assignments"
          description="View your child's assignments and submission status"
        />
        <Card>
          <CardContent className="py-12 text-center">
            <PersonIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground">No linked children found</p>
            <p className="text-sm text-muted-foreground mt-2">
              Please contact the school to link your children to your account.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const selectedChild = children.find((c) => c.id === selectedChildId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Child's Assignments"
        description="View your child's assignments and submission status"
      />

      {/* Child Selector */}
      {children.length > 1 && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium">Select Child:</span>
              <Select
                value={selectedChildId}
                onValueChange={setSelectedChildId}
              >
                <SelectTrigger className="w-[250px]">
                  <SelectValue placeholder="Select a child" />
                </SelectTrigger>
                <SelectContent>
                  {children.map((child) => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.full_name}
                      {child.admission_number && ` (${child.admission_number})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-5">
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
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {stats.pending}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {stats.submitted}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Graded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {stats.graded}
            </div>
            {stats.total > 0 && (
              <Progress
                value={(stats.graded / stats.total) * 100}
                className="mt-2 h-1"
              />
            )}
          </CardContent>
        </Card>
        <Card className={stats.overdue > 0 ? "border-destructive" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {stats.overdue}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Filter */}
      <Tabs
        value={statusFilter}
        onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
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

      {/* Assignments List */}
      {filteredAssignments && filteredAssignments.length > 0 ? (
        <div className="grid gap-4">
          {filteredAssignments.map((assignment) => {
            const statusInfo = getStatusInfo(
              assignment.child_submission,
              assignment.due_date
            );
            const dueInfo = getDueInfo(assignment.due_date);
            const StatusIcon = statusInfo.icon;

            return (
              <Card key={assignment.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">
                        {assignment.title}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-2">
                        <MenuBookIcon className="h-4 w-4" />
                        {assignment.course?.name} •{" "}
                        {assignment.class_section?.name}
                      </CardDescription>
                    </div>
                    <Badge
                      variant={statusInfo.variant}
                      className="flex items-center gap-1"
                    >
                      <StatusIcon className="h-3 w-3" />
                      {statusInfo.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <CalendarTodayIcon className="h-4 w-4" />
                        <span
                          className={
                            dueInfo.urgent ? "text-destructive font-medium" : ""
                          }
                        >
                          {dueInfo.text}
                        </span>
                      </div>
                      {assignment.total_points && (
                        <div className="text-muted-foreground">
                          {assignment.total_points} points
                        </div>
                      )}
                    </div>
                    {assignment.child_submission?.status === "graded" && (
                      <div className="text-green-600 font-medium">
                        Score: {assignment.child_submission.score}/
                        {assignment.total_points}
                        {assignment.child_submission.grade &&
                          ` (${assignment.child_submission.grade})`}
                      </div>
                    )}
                  </div>

                  {assignment.description && (
                    <p className="mt-3 text-sm text-muted-foreground line-clamp-2">
                      {assignment.description}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground">
              {statusFilter === "all"
                ? "No assignments found"
                : `No ${statusFilter} assignments`}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
