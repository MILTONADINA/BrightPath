/**
 * Parent Child Assignments Page
 * Read-only view of assignments for parent's children
 */

import { useState, useMemo } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import PersonIcon from "@mui/icons-material/Person";
import { useNavigate } from "react-router-dom";
import { isPast } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useParentChildAssignments } from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { studentPortalService } from "@/lib/api/student-portal";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { ChildAssignmentStatsCards } from "./ChildAssignmentStatsCards";
import { ChildAssignmentCard } from "./ChildAssignmentCard";

interface _ChildInfo {
  id: string;
  full_name: string;
  admission_number?: string;
}

export default function ChildAssignments() {
  const _navigate = useNavigate();
  const { user } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "submitted" | "graded"
  >("all");

  // Get parent's linked children
  const {
    data: children,
    isLoading: loadingChildren,
    error: childrenError,
    refetch: refetchChildren,
  } = useQuery({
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
  const {
    data: assignments,
    isLoading: loadingAssignments,
    error: assignmentsError,
    refetch: refetchAssignments,
  } = useParentChildAssignments(selectedChildId);

  const isLoading = loadingChildren || loadingAssignments;

  // Filter assignments
  const filteredAssignments = useMemo(() => {
    if (!assignments) return [];
    return assignments.filter((a) => {
      if (statusFilter === "all") return true;
      const submission = a.child_submission;
      if (statusFilter === "pending") {
        return !submission || ["not_started", "in_progress"].includes(submission.status);
      }
      if (statusFilter === "submitted") {
        return submission?.status === "submitted" || submission?.status === "late";
      }
      if (statusFilter === "graded") {
        return submission?.status === "graded" || submission?.status === "returned";
      }
      return true;
    });
  }, [assignments, statusFilter]);

  // Calculate stats
  const stats = useMemo(() => {
    if (!assignments) return { total: 0, pending: 0, submitted: 0, graded: 0, overdue: 0 };
    return {
      total: assignments.length,
      pending: assignments.filter((a) => {
        const sub = a.child_submission;
        return !sub || ["not_started", "in_progress"].includes(sub.status || "not_started");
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
        const isPending = !sub || ["not_started", "in_progress"].includes(sub.status || "not_started");
        return isPending && isPast(new Date(a.due_date));
      }).length,
    };
  }, [assignments]);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (childrenError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Child's Assignments" description="View your child's assignments and submission status" />
        <ErrorState error={childrenError} retry={() => void refetchChildren()} />
      </Box>
    );
  }

  if (!children || children.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Child's Assignments" description="View your child's assignments and submission status" />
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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Child's Assignments" description="View your child's assignments and submission status" />

      {/* Child Selector */}
      {children.length > 1 && (
        <Card>
          <CardContent sx={{ py: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Select Child:</Box>
              <Select value={selectedChildId} onValueChange={setSelectedChildId}>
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

      <ChildAssignmentStatsCards stats={stats} />

      {/* Status Filter */}
      <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
        <TabsList>
          <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
          <TabsTrigger value="submitted">Submitted ({stats.submitted})</TabsTrigger>
          <TabsTrigger value="graded">Graded ({stats.graded})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Assignments List */}
      {assignmentsError ? (
        <ErrorState error={assignmentsError} retry={() => void refetchAssignments()} />
      ) : filteredAssignments && filteredAssignments.length > 0 ? (
        <Box sx={{ display: 'grid', gap: 2 }}>
          {filteredAssignments.map((assignment) => (
            <ChildAssignmentCard key={assignment.id} assignment={assignment} />
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {statusFilter === "all" ? "No assignments found" : `No ${statusFilter} assignments`}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
