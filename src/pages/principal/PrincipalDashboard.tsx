/**
 * Principal Dashboard
 * Comprehensive dashboard for school principals with real-time data
 * Matches specification: Key metrics, recent activity, alerts, and quick actions
 */

import { useQuery } from "@tanstack/react-query";
import AddIcon from "@mui/icons-material/Add";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useNavigate } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useStudents } from "@/hooks/useStudents";
import { useSchoolStats } from "@/hooks/useSchoolStats";
import { useStaffStats } from "@/hooks/useStaff";
import { useSchoolAttendanceStats } from "@/hooks/useAttendanceStats";
import { useFeeStats } from "@/hooks/useFees";
import { useAssessments } from "@/hooks/useGrades";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";

export default function PrincipalDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();

  // Fetch all dashboard data
  const {
    data: studentStats,
    isLoading: studentsLoading,
    error: studentsError,
  } = useSchoolStats();
  const {
    data: staffData,
    isLoading: staffLoading,
    error: staffError,
  } = useStaffStats();
  const {
    data: attendanceStats,
    isLoading: attendanceLoading,
    error: attendanceError,
  } = useSchoolAttendanceStats();
  const {
    data: feeStats,
    isLoading: feesLoading,
    error: feesError,
  } = useFeeStats();
  const {
    data: assessments,
    isLoading: assessmentsLoading,
    error: assessmentsError,
  } = useAssessments();

  // Get pending approvals (assessments awaiting release)
  const { data: pendingApprovals, error: approvalsError } = useQuery({
    queryKey: ["pending-approvals", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id)
        return { assessments: 0, expenses: 0, leaveRequests: 0 };

      // Assessments awaiting principal release (exam_verified but not released)
      const { count: assessmentCount } = await supabase
        .from("assessments")
        .select("*", { count: "exact", head: true })
        .eq("workflow_status", "exam_verified")
        .is("released_at", null);

      // Check for expense approvals and leave requests tables
      let expenseCount = 0;
      let leaveRequestCount = 0;

      try {
        // Try to query expense_approvals table if it exists
        const { count: expenseApprovalCount, error: expenseError } =
          await supabase
            .from("expense_approvals")
            .select("*", { count: "exact", head: true })
            .eq("status", "pending")
            .eq("school_id", profile.school_id);

        // Check if error is 404 (table doesn't exist) or other error
        if (expenseError) {
          // Only ignore 404 errors (table doesn't exist), log others
          if (
            expenseError.code !== "PGRST116" &&
            expenseError.code !== "42P01"
          ) {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.warn("Error querying expense_approvals:", expenseError);
          }
        } else if (expenseApprovalCount !== null) {
          expenseCount = expenseApprovalCount;
        }
      } catch (error) {
        // Table doesn't exist or other error, ignore
        if (
          error instanceof Error &&
          !error.message.includes("relation") &&
          !error.message.includes("does not exist")
        ) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn("Error querying expense_approvals:", error);
        }
      }

      try {
        // Try to query leave_requests table if it exists
        const { count: leaveRequestApprovalCount, error: leaveError } =
          await supabase
            .from("staff_leave_requests")
            .select("*", { count: "exact", head: true })
            .eq("status", "pending")
            .eq("school_id", profile.school_id);

        // Check if error is 404 (table doesn't exist) or other error
        if (leaveError) {
          // Only ignore 404 errors (table doesn't exist), log others
          if (leaveError.code !== "PGRST116" && leaveError.code !== "42P01") {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.warn("Error querying leave_requests:", leaveError);
          }
        } else if (leaveRequestApprovalCount !== null) {
          leaveRequestCount = leaveRequestApprovalCount;
        }
      } catch (error) {
        // Table doesn't exist or other error, ignore
        if (
          error instanceof Error &&
          !error.message.includes("relation") &&
          !error.message.includes("does not exist")
        ) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn("Error querying leave_requests:", error);
        }
      }

      return {
        assessments: assessmentCount || 0,
        expenses: expenseCount,
        leaveRequests: leaveRequestCount,
      };
    },
    enabled: !!profile?.school_id,
  });

  // Get recent communications
  const { data: recentCommunications, error: communicationsError } = useQuery({
    queryKey: ["recent-communications", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data } = await supabase
        .from("notifications")
        .select("id, subject, channel, status, created_at, metadata")
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(5);

      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get upcoming events
  const { data: upcomingEvents, error: eventsError } = useQuery({
    queryKey: ["upcoming-events", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      try {
        const today = new Date().toISOString().split("T")[0];
        const { data, error } = await supabase
          .from("calendar_events")
          .select("id, title, start_date, end_date, event_type")
          .eq("school_id", profile.school_id)
          .gte("start_date", today)
          .order("start_date", { ascending: true })
          .limit(3);

        if (error) {
          // If table doesn't exist or query fails, return empty array
          if (
            error.code === "PGRST116" ||
            error.code === "42P01" ||
            error.code === "P0001"
          ) {
            return [];
          }
          throw error;
        }

        return data || [];
      } catch (error) {
        // Return empty array on any error (table doesn't exist, query error, etc.)
        return [];
      }
    },
    enabled: !!profile?.school_id,
  });

  // Get system alerts (integration status, etc.)
  const { data: systemAlerts, error: alertsError } = useQuery({
    queryKey: ["system-alerts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const alerts: Array<{ type: string; message: string; action?: string }> =
        [];

      // Check M-Pesa integration
      try {
        const { data: mpesaSettings, error: mpesaError } = await supabase
          .from("payment_gateway_settings")
          .select("is_enabled")
          .eq("tenant_id", profile.tenant_id)
          .eq("gateway_type", "mpesa")
          .maybeSingle();

        // Only show alert if table exists and integration is not enabled
        if (!mpesaError && !mpesaSettings?.is_enabled) {
          alerts.push({
            type: "integration",
            message: "M-Pesa integration not configured",
            action: "/settings/integrations",
          });
        }
      } catch (error) {
        // Table doesn't exist, ignore
      }

      // Check SMS integration
      try {
        const { data: smsSettings, error: smsError } = await supabase
          .from("sms_settings")
          .select("is_enabled")
          .eq("tenant_id", profile.tenant_id)
          .maybeSingle();

        // Only show alert if table exists and integration is not enabled
        if (!smsError && !smsSettings?.is_enabled) {
          alerts.push({
            type: "integration",
            message: "SMS service is not set up",
            action: "/settings/integrations",
          });
        }
      } catch (error) {
        // Table doesn't exist, ignore
      }

      return alerts;
    },
    enabled: !!profile?.tenant_id,
  });

  // Get overdue fees summary
  const { data: overdueFees, error: overdueFeesError } = useQuery({
    queryKey: ["overdue-fees", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { count: 0, total: 0 };

      try {
        const today = new Date().toISOString().split("T")[0];
        // Query invoices that are overdue (due_date < today and not fully paid)
        const { data: invoices, error } = await supabase
          .from("invoices")
          .select("id, balance, due_date, status")
          .eq("tenant_id", profile.tenant_id)
          .lt("due_date", today)
          .neq("status", "paid");

        if (error) {
          // If query fails, return empty result
          if (
            error.code === "PGRST116" ||
            error.code === "42P01" ||
            error.code === "P0001"
          ) {
            return { count: 0, total: 0 };
          }
          throw error;
        }

        // Filter for invoices with balance > 0 (overdue)
        const overdueInvoices =
          invoices?.filter((inv) => {
            const balance = Number(inv.balance) || 0;
            return balance > 0;
          }) || [];

        const total = overdueInvoices.reduce(
          (sum, inv) => sum + (Number(inv.balance) || 0),
          0
        );
        return {
          count: overdueInvoices.length,
          total,
        };
      } catch (error) {
        // Return empty result on any error
        return { count: 0, total: 0 };
      }
    },
    enabled: !!profile?.tenant_id,
  });

  const isLoading =
    studentsLoading ||
    staffLoading ||
    attendanceLoading ||
    feesLoading ||
    assessmentsLoading;

  // Collect all errors
  const errors = [
    studentsError,
    staffError,
    attendanceError,
    feesError,
    assessmentsError,
    approvalsError,
    communicationsError,
    eventsError,
    alertsError,
    overdueFeesError,
  ].filter(Boolean);

  // Critical errors that prevent dashboard from loading
  const criticalError = studentsError || staffError || feesError;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (criticalError) {
    return (
      <ErrorState
        error={criticalError}
        title="Failed to load dashboard"
        message="We couldn't load the principal dashboard data. Please try again."
        retry={() => window.location.reload()}
      />
    );
  }

  // Calculate metrics
  const totalStudents = studentStats?.totalStudents || 0;
  const totalStaff = staffData?.length || 0;
  const attendanceRate = attendanceStats?.attendanceRate || 0;
  const feeCollectionRate =
    feeStats && feeStats.totalInvoiced > 0
      ? (feeStats.totalCollected / feeStats.totalInvoiced) * 100
      : 0;
  const pendingCount =
    (pendingApprovals?.assessments || 0) +
    (pendingApprovals?.expenses || 0) +
    (pendingApprovals?.leaveRequests || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Principal Dashboard"
        description="Mission control for your school operations"
      />

      {/* Top Section: Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card
          className="cursor-pointer hover:bg-accent/50 transition-colors"
          onClick={() => {
            try {
              navigate("/students");
            } catch (error) {
              import("@/lib/production-logger")
                .then(({ prodConsole }) => {
                  prodConsole.error(
                    "[PrincipalDashboard] Navigation error:",
                    error
                  );
                })
                .catch(() =>
                  console.error(
                    "[PrincipalDashboard] Logger import failed, navigation error:",
                    error
                  )
                );
            }
          }}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Students
            </CardTitle>
            <PeopleIcon className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStudents}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Enrolled this year
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:bg-accent/50 transition-colors"
          onClick={() => {
            try {
              navigate("/staff");
            } catch (error) {
              import("@/lib/production-logger")
                .then(({ prodConsole }) => {
                  prodConsole.error(
                    "[PrincipalDashboard] Navigation error:",
                    error
                  );
                })
                .catch(() =>
                  console.error(
                    "[PrincipalDashboard] Logger import failed, navigation error:",
                    error
                  )
                );
            }
          }}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Staff
            </CardTitle>
            <SchoolIcon className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStaff}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active employees
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:bg-accent/50 transition-colors"
          onClick={() => navigate("/finance/dashboard")}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Fee Collection
            </CardTitle>
            <AttachMoneyIcon className="h-5 w-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {feeCollectionRate.toFixed(0)}%
            </div>
            <Progress value={feeCollectionRate} className="mt-2 h-2" />
            <p className="text-xs text-muted-foreground mt-1">This term</p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:bg-accent/50 transition-colors"
          onClick={() => navigate("/attendance-management")}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Today's Attendance
            </CardTitle>
            <TrendingUpIcon className="h-5 w-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {attendanceRate.toFixed(0)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {attendanceStats?.present || 0} present,{" "}
              {attendanceStats?.absent || 0} absent
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:bg-accent/50 transition-colors"
          onClick={() => navigate("/principal/approvals")}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Actions
            </CardTitle>
            <ErrorIcon className="h-5 w-5 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
            {pendingCount > 0 && (
              <Badge variant="destructive" className="mt-2">
                Needs attention
              </Badge>
            )}
            {pendingCount === 0 && (
              <p className="text-xs text-muted-foreground mt-1">All clear</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Middle Section: Recent Activity and Alerts */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Recent Communications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ChatIcon className="h-5 w-5" />
              Recent Communications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {communicationsError ? (
              <ErrorState
                error={communicationsError}
                title="Failed to load communications"
                message="Unable to load recent communications."
                className="min-h-[100px]"
              />
            ) : recentCommunications && recentCommunications.length > 0 ? (
              recentCommunications.slice(0, 5).map((comm) => (
                <div
                  key={comm.id}
                  className="flex items-start justify-between text-sm"
                >
                  <div className="flex-1">
                    <p className="font-medium">
                      {comm.subject || "No subject"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {comm.channel} •{" "}
                      {format(new Date(comm.created_at), "MMM d")}
                    </p>
                  </div>
                  <Badge
                    variant={comm.status === "sent" ? "default" : "secondary"}
                    className="ml-2"
                  >
                    {comm.status}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No recent communications
              </p>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="w-full mt-2"
              onClick={() => navigate("/communication")}
            >
              View All Messages <ArrowForwardIcon className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {/* Upcoming Events */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarTodayIcon className="h-5 w-5" />
              Upcoming Events
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {eventsError ? (
              <ErrorState
                error={eventsError}
                title="Failed to load events"
                message="Unable to load upcoming events."
                className="min-h-[100px]"
              />
            ) : upcomingEvents && upcomingEvents.length > 0 ? (
              upcomingEvents.slice(0, 3).map((event) => (
                <div key={event.id} className="text-sm">
                  <p className="font-medium">{event.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(event.start_date), "MMM d, yyyy")}
                    {event.event_type && ` • ${event.event_type}`}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No upcoming events
              </p>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="w-full mt-2"
              onClick={() => navigate("/calendar")}
            >
              View Calendar <ArrowForwardIcon className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {/* System Alerts & Overdue Fees */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <NotificationsIcon className="h-5 w-5" />
              Alerts & Warnings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {systemAlerts && systemAlerts.length > 0 && (
              <div className="space-y-2">
                {systemAlerts.map((alert, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-sm">
                    <ErrorIcon className="h-4 w-4 text-warning mt-0.5" />
                    <div className="flex-1">
                      <p>{alert.message}</p>
                      {alert.action && (
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-xs"
                          onClick={() => navigate(alert.action!)}
                        >
                          Click here to set up
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {overdueFees && overdueFees.count > 0 && (
              <div className="flex items-start gap-2 text-sm pt-2 border-t">
                <AttachMoneyIcon className="h-4 w-4 text-destructive mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">
                    {overdueFees.count} overdue invoice
                    {overdueFees.count !== 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total: {formatCurrency(overdueFees.total)}
                  </p>
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs"
                    onClick={() => navigate("/finance/invoices?status=overdue")}
                  >
                    View overdue fees
                  </Button>
                </div>
              </div>
            )}

            {(!systemAlerts || systemAlerts.length === 0) &&
              (!overdueFees || overdueFees.count === 0) && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircleIcon className="h-4 w-4 text-success" />
                  <p>No alerts at this time</p>
                </div>
              )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Section: Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks and shortcuts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/staff?action=invite")}
            >
              <PersonAddIcon className="h-5 w-5" />
              <span>Invite Staff</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/students?action=add")}
            >
              <AddIcon className="h-5 w-5" />
              <span>Add Student</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/communication?action=compose")}
            >
              <ChatIcon className="h-5 w-5" />
              <span>Send Announcement</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/reports")}
            >
              <DescriptionIcon className="h-5 w-5" />
              <span>View Reports</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => navigate("/settings")}
            >
              <SettingsIcon className="h-5 w-5" />
              <span>Settings</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Grade Release Workflow */}
      {assessments &&
        assessments.filter(
          (a) => a.workflow_status === "exam_verified" && !a.released_at
        ).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Grade Release Workflow</CardTitle>
              <CardDescription>
                Assessments ready for final release
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {assessments
                  .filter(
                    (a) =>
                      a.workflow_status === "exam_verified" && !a.released_at
                  )
                  .slice(0, 5)
                  .map((assessment) => (
                    <div
                      key={assessment.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{assessment.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {assessment.class_sections?.name} •{" "}
                          {assessment.courses?.name}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() =>
                          navigate(`/grades/assessment/${assessment.id}`)
                        }
                      >
                        Review & Release
                      </Button>
                    </div>
                  ))}
              </div>
              <Button
                variant="outline"
                className="w-full mt-4"
                onClick={() => navigate("/principal/grade-release")}
              >
                View All Pending Releases
              </Button>
            </CardContent>
          </Card>
        )}
    </div>
  );
}
