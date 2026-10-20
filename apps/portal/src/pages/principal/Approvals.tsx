/**
 * Principal Approvals Page
 * Workflow for reviewing and approving items pending principal action
 *
 * Pending items include:
 * - Assessments awaiting verification (submitted by teachers)
 * - Staff leave requests
 * - Expense approvals (if finance module enabled)
 */

import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useLeaveIntent } from "@/hooks/useLeaveIntent";
import { principalPortalService } from "@/lib/api/principal-portal";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { LeaveDenialAction } from "./LeaveDenialAction";

const Approvals = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("assessments");

  // Fetch assessments pending principal action
  const { data: pendingAssessments, isLoading: assessmentsLoading, error: assessmentsError, refetch: refetchAssessments } = useQuery({
    queryKey: ["pending-assessments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return principalPortalService.getPendingAssessments(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch pending leave requests
  const { data: pendingLeaveRequests, isLoading: leaveLoading, error: leaveError, refetch: refetchLeaveRequests } = useQuery({
    queryKey: ["pending-leave-requests", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return principalPortalService.getPendingLeaveRequests(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Verify a submitted assessment; release is a separate workflow step.
  const approveAssessmentMutation = useMutation({
    mutationFn: async (assessmentId: string) => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");
      return principalPortalService.approveAssessment(profile.tenant_id, assessmentId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["pending-assessments"] });
      toast.success("Assessment verified successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to verify: ${err.message}`);
    },
  });

  const leaveIntents = useLeaveIntent();

  // Approve leave request
  const approveLeaveRequestMutation = useMutation({
    mutationFn: async ({ requestId, version }: { requestId: string; version: number }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
      const key = `approve:${requestId}:${version}`;
      await principalPortalService.approveLeaveRequest(profile.tenant_id, requestId, profile.id, leaveIntents.take(key), version);
      leaveIntents.clear(key);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] });
      toast.success("Leave request approved");
    },
    onError: (err: Error) => {
      void queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] }); // a stale version must reload
      toast.error(`Failed to approve: ${err.message}`);
    },
  });

  // Deny leave request
  const denyLeaveRequestMutation = useMutation({
    mutationFn: async ({ requestId, version, reason }: { requestId: string; version: number; reason: string }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
      const key = `deny:${requestId}:${version}:${reason}`;
      await principalPortalService.denyLeaveRequest(profile.tenant_id, requestId, profile.id, reason, leaveIntents.take(key), version);
      leaveIntents.clear(key);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] });
      toast.success("Leave request denied");
    },
    onError: (err: Error) => {
      void queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] }); // a stale version must reload
      toast.error(`Failed to deny: ${err.message}`);
    },
  });

  const isLoading = assessmentsLoading || leaveLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const loadError = assessmentsError || leaveError;
  if (loadError) {
    return <ErrorState error={loadError} title="Failed to load approvals" message="Unable to load the pending approval queues." retry={() => { void refetchAssessments(); void refetchLeaveRequests(); }} />;
  }

  const totalPending = (pendingAssessments?.length || 0) + (pendingLeaveRequests?.length || 0);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Approvals"
        description="Review and approve pending items requiring principal action"
      />

      {/* Summary Card */}
      <Card>
        <CardContent sx={{ py: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{totalPending} pending items</Box>
              </Box>
            </Box>
            {totalPending === 0 && (
              <Badge variant="outline" sx={{ gap: 0.5 }}>
                <CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                All clear
              </Badge>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Tabs for different approval types */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <TabsTrigger value="assessments" sx={{ gap: 1 }}>
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            Assessments
            {pendingAssessments && pendingAssessments.length > 0 && (
              <Badge variant="secondary" sx={{ ml: 0.5 }}>{pendingAssessments.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="leave" sx={{ gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
            Leave Requests
            {pendingLeaveRequests && pendingLeaveRequests.length > 0 && (
              <Badge variant="secondary" sx={{ ml: 0.5 }}>{pendingLeaveRequests.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Assessments Tab */}
        <TabsContent value="assessments">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SchoolIcon sx={{ height: 20, width: 20 }} />
                Pending Assessment Verifications
              </CardTitle>
              <CardDescription>
                Review submitted assessments before the separate grade-release step
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!pendingAssessments || pendingAssessments.length === 0 ? (
                <Alert>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <AlertDescription>
                    No assessments pending verification.
                  </AlertDescription>
                </Alert>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {pendingAssessments.map((assessment) => (
                    <Box key={assessment.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="h3" sx={{ fontWeight: 600 }}>{assessment.name}</Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                          <Badge variant="outline">{assessment.type}</Badge>
                          <span>Max: {assessment.max_marks}</span>
                          {assessment.terms?.name && (
                            <span>• {assessment.terms.name}</span>
                          )}
                          {assessment.due_date && (
                            <span>• Due: {formatDbDate(assessment.due_date, "MMM d, yyyy")}</span>
                          )}
                        </Box>
                      </div>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          size="sm"
                          onClick={() => approveAssessmentMutation.mutate(assessment.id)}
                          disabled={approveAssessmentMutation.isPending}
                        >
                          <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Verify
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Leave Requests Tab */}
        <TabsContent value="leave">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 20, width: 20 }} />
                Staff Leave Requests
              </CardTitle>
              <CardDescription>
                Approve or deny staff leave requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!pendingLeaveRequests || pendingLeaveRequests.length === 0 ? (
                <Alert>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <AlertDescription>
                    No pending leave requests.
                  </AlertDescription>
                </Alert>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {pendingLeaveRequests.map((request) => (
                    <Box key={request.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="h3" sx={{ fontWeight: 600 }}>
                          {request.staff?.profiles?.full_name || "Staff Member"}
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                          <Badge variant="outline">{request.leave_type}</Badge>
                          <span>
                            {formatDbDate(request.start_date, "MMM d")} - {formatDbDate(request.end_date, "MMM d, yyyy")}
                          </span>
                        </Box>
                        {request.reason_category && (
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, maxWidth: 'md', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {request.reason_category}
                          </Box>
                        )}
                      </div>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <LeaveDenialAction
                          disabled={denyLeaveRequestMutation.isPending}
                          onDeny={(reason) => denyLeaveRequestMutation.mutate({ requestId: request.id, version: request.version, reason })}
                        />
                        <Button
                          size="sm"
                          onClick={() => approveLeaveRequestMutation.mutate({ requestId: request.id, version: request.version })}
                          disabled={approveLeaveRequestMutation.isPending}
                        >
                          <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          Approve
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default Approvals;
