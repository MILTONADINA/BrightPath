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
import { studentPortalService } from "@/lib/api/student-portal";
import { useQuery } from "@tanstack/react-query";
import type { SubmissionStatus } from "@/types/database";
import Box from "@mui/material/Box";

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
      return studentPortalService.getParentChildren(user.id);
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (!children || children.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="Child's Assignments"
          description="View your child's assignments and submission status"
        />
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <PersonIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>No linked children found</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
              Please contact the school to link your children to your account.
            </Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  const selectedChild = children.find((c) => c.id === selectedChildId);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Child's Assignments"
        description="View your child's assignments and submission status"
      />

      {/* Child Selector */}
      {children.length > 1 && (
        <Card>
          <CardContent sx={{ py: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Select Child:</Box>
              <Select
                value={selectedChildId}
                onValueChange={setSelectedChildId}
              >
                <SelectTrigger sx={{ width: '250px' }}>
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
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Stats Overview */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>
              {stats.pending}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {stats.submitted}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Graded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {stats.graded}
            </Box>
            {stats.total > 0 && (
              <Progress
                value={(stats.graded / stats.total) * 100}
                sx={{ mt: 1, height: 4 }}
              />
            )}
          </CardContent>
        </Card>
        <Card className={stats.overdue > 0 ? "border-destructive" : ""}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Overdue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
              {stats.overdue}
            </Box>
          </CardContent>
        </Card>
      </Box>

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
        <Box sx={{ display: 'grid', gap: 2 }}>
          {filteredAssignments.map((assignment) => {
            const statusInfo = getStatusInfo(
              assignment.child_submission,
              assignment.due_date
            );
            const dueInfo = getDueInfo(assignment.due_date);
            const StatusIcon = statusInfo.icon;

            return (
              <Card key={assignment.id}>
                <CardHeader sx={{ pb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <CardTitle sx={{ fontSize: '1.125rem' }}>
                        {assignment.title}
                      </CardTitle>
                      <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <MenuBookIcon sx={{ height: 16, width: 16 }} />
                        {assignment.course?.name} •{" "}
                        {assignment.class_section?.name}
                      </CardDescription>
                    </Box>
                    <Badge
                      variant={statusInfo.variant}
                      sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                    >
                      <StatusIcon sx={{ height: 12, width: 12 }} />
                      {statusInfo.label}
                    </Badge>
                  </Box>
                </CardHeader>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
                        <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                        <span
                          className={
                            dueInfo.urgent ? "text-destructive font-medium" : ""
                          }
                        >
                          {dueInfo.text}
                        </span>
                      </Box>
                      {assignment.total_points && (
                        <Box sx={{ color: 'text.secondary' }}>
                          {assignment.total_points} points
                        </Box>
                      )}
                    </Box>
                    {assignment.child_submission?.status === "graded" && (
                      <Box sx={{ color: 'green.600', fontWeight: 500 }}>
                        Score: {assignment.child_submission.score}/
                        {assignment.total_points}
                        {assignment.child_submission.grade &&
                          ` (${assignment.child_submission.grade})`}
                      </Box>
                    )}
                  </Box>

                  {assignment.description && (
                    <Box component="p" className="line-clamp-2" sx={{ mt: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                      {assignment.description}
                    </Box>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {statusFilter === "all"
                ? "No assignments found"
                : `No ${statusFilter} assignments`}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
