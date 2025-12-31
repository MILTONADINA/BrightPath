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
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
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
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface Assessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date: string | null;
  is_published: boolean;
  created_at: string;
  terms?: { name: string } | null;
}

interface LeaveRequest {
  id: string;
  start_date: string;
  end_date: string;
  leave_type: string;
  reason: string;
  status: string;
  created_at: string;
  staff?: {
    profiles?: { full_name: string } | null;
  } | null;
}

const Approvals = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("assessments");

  // Fetch assessments pending principal action
  // In the workflow: teacher submits -> HOD verifies -> Exam verifies -> Principal releases
  // We show assessments that are ready for release (is_published = false, could add workflow_status later)
  const { data: pendingAssessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["pending-assessments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("assessments")
        .select(`
          id,
          name,
          type,
          max_marks,
          due_date,
          is_published,
          created_at,
          terms(name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("is_published", false)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as Assessment[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch pending leave requests
  const { data: pendingLeaveRequests, isLoading: leaveLoading } = useQuery({
    queryKey: ["pending-leave-requests", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      try {
        const { data, error } = await supabase
          .from("staff_leave_requests")
          .select(`
            id,
            start_date,
            end_date,
            leave_type,
            reason,
            status,
            created_at,
            staff(
              profiles(full_name)
            )
          `)
          .eq("tenant_id", profile.tenant_id)
          .eq("status", "pending")
          .order("created_at", { ascending: false });

        if (error) {
          // Table might not exist
          if (error.code === "PGRST116" || error.code === "42P01") {
            return [];
          }
          throw error;
        }
        return (data || []) as LeaveRequest[];
      } catch {
        return [];
      }
    },
    enabled: !!profile?.tenant_id,
  });

  // Approve assessment (publish)
  const approveAssessmentMutation = useMutation({
    mutationFn: async (assessmentId: string) => {
      const { error } = await supabase
        .from("assessments")
        .update({ is_published: true })
        .eq("id", assessmentId)
        .eq("tenant_id", profile?.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-assessments"] });
      toast.success("Assessment published successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to publish: ${err.message}`);
    },
  });

  // Approve leave request
  const approveLeaveRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase
        .from("staff_leave_requests")
        .update({
          status: "approved",
          approved_by: profile?.id,
          approved_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .eq("tenant_id", profile?.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] });
      toast.success("Leave request approved");
    },
    onError: (err: Error) => {
      toast.error(`Failed to approve: ${err.message}`);
    },
  });

  // Deny leave request
  const denyLeaveRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase
        .from("staff_leave_requests")
        .update({
          status: "rejected",
          approved_by: profile?.id,
          approved_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .eq("tenant_id", profile?.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] });
      toast.success("Leave request denied");
    },
    onError: (err: Error) => {
      toast.error(`Failed to deny: ${err.message}`);
    },
  });

  const isLoading = assessmentsLoading || leaveLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  const totalPending = (pendingAssessments?.length || 0) + (pendingLeaveRequests?.length || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals"
        description="Review and approve pending items requiring principal action"
      />

      {/* Summary Card */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{totalPending} pending items</span>
              </div>
            </div>
            {totalPending === 0 && (
              <Badge variant="outline" className="gap-1">
                <CheckCircleIcon className="h-3 w-3 text-green-600" />
                All clear
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs for different approval types */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="assessments" className="gap-2">
            <DescriptionIcon className="h-4 w-4" />
            Assessments
            {pendingAssessments && pendingAssessments.length > 0 && (
              <Badge variant="secondary" className="ml-1">{pendingAssessments.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="leave" className="gap-2">
            <CalendarTodayIcon className="h-4 w-4" />
            Leave Requests
            {pendingLeaveRequests && pendingLeaveRequests.length > 0 && (
              <Badge variant="secondary" className="ml-1">{pendingLeaveRequests.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Assessments Tab */}
        <TabsContent value="assessments">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SchoolIcon className="h-5 w-5" />
                Pending Assessment Releases
              </CardTitle>
              <CardDescription>
                Review and publish assessments to make grades visible to students/parents
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!pendingAssessments || pendingAssessments.length === 0 ? (
                <Alert>
                  <CheckCircleIcon className="h-4 w-4 text-green-600" />
                  <AlertDescription>
                    No assessments pending release. All assessments have been published.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-3">
                  {pendingAssessments.map((assessment) => (
                    <div key={assessment.id} className="flex justify-between items-center p-4 border rounded-lg">
                      <div>
                        <h3 className="font-semibold">{assessment.name}</h3>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Badge variant="outline">{assessment.type}</Badge>
                          <span>Max: {assessment.max_marks}</span>
                          {assessment.terms?.name && (
                            <span>• {assessment.terms.name}</span>
                          )}
                          {assessment.due_date && (
                            <span>• Due: {format(new Date(assessment.due_date), "MMM d, yyyy")}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => approveAssessmentMutation.mutate(assessment.id)}
                          disabled={approveAssessmentMutation.isPending}
                        >
                          <CheckCircleIcon className="mr-2 h-4 w-4" />
                          Publish
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Leave Requests Tab */}
        <TabsContent value="leave">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PeopleIcon className="h-5 w-5" />
                Staff Leave Requests
              </CardTitle>
              <CardDescription>
                Approve or deny staff leave requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!pendingLeaveRequests || pendingLeaveRequests.length === 0 ? (
                <Alert>
                  <CheckCircleIcon className="h-4 w-4 text-green-600" />
                  <AlertDescription>
                    No pending leave requests.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-3">
                  {pendingLeaveRequests.map((request) => (
                    <div key={request.id} className="flex justify-between items-center p-4 border rounded-lg">
                      <div>
                        <h3 className="font-semibold">
                          {request.staff?.profiles?.full_name || "Staff Member"}
                        </h3>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Badge variant="outline">{request.leave_type}</Badge>
                          <span>
                            {format(new Date(request.start_date), "MMM d")} - {format(new Date(request.end_date), "MMM d, yyyy")}
                          </span>
                        </div>
                        {request.reason && (
                          <p className="text-sm text-muted-foreground mt-1 max-w-md truncate">
                            {request.reason}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => denyLeaveRequestMutation.mutate(request.id)}
                          disabled={denyLeaveRequestMutation.isPending}
                        >
                          <CancelIcon className="mr-2 h-4 w-4" />
                          Deny
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => approveLeaveRequestMutation.mutate(request.id)}
                          disabled={approveLeaveRequestMutation.isPending}
                        >
                          <CheckCircleIcon className="mr-2 h-4 w-4" />
                          Approve
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Approvals;
