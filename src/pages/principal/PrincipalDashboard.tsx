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
import { principalPortalService } from "@/lib/api/principal-portal";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import { prodConsole } from "@/lib/production-logger";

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
      return principalPortalService.getPendingApprovals(profile.school_id);
    },
    enabled: !!profile?.school_id,
  });

  // Get recent communications
  const { data: recentCommunications, error: communicationsError } = useQuery({
    queryKey: ["recent-communications", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return principalPortalService.getRecentCommunications(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Get upcoming events
  const { data: upcomingEvents, error: eventsError } = useQuery({
    queryKey: ["upcoming-events", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      return principalPortalService.getUpcomingEvents(profile.school_id);
    },
    enabled: !!profile?.school_id,
  });

  // Get system alerts (integration status, etc.)
  const { data: systemAlerts, error: alertsError } = useQuery({
    queryKey: ["system-alerts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return principalPortalService.getSystemAlerts(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Get overdue fees summary
  const { data: overdueFees, error: overdueFeesError } = useQuery({
    queryKey: ["overdue-fees", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { count: 0, total: 0 };
      return principalPortalService.getOverdueFees(profile.tenant_id);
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Principal Dashboard"
        description="Mission control for your school operations"
      />

      {/* Top Section: Key Metrics */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card
          className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }}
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
                .catch(() => {});
            }
          }}
        >
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Students
            </CardTitle>
            <PeopleIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStudents}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Enrolled this year
            </Box>
          </CardContent>
        </Card>

        <Card
          className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }}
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
                .catch(() => {});
            }
          }}
        >
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Staff
            </CardTitle>
            <SchoolIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStaff}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Active employees
            </Box>
          </CardContent>
        </Card>

        <Card
          className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }}
          onClick={() => navigate("/finance/dashboard")}
        >
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Fee Collection
            </CardTitle>
            <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {feeCollectionRate.toFixed(0)}%
            </Box>
            <Progress value={feeCollectionRate} sx={{ mt: 1, height: 8 }} />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>This term</Box>
          </CardContent>
        </Card>

        <Card
          className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }}
          onClick={() => navigate("/attendance-management")}
        >
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Today's Attendance
            </CardTitle>
            <TrendingUpIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {attendanceRate.toFixed(0)}%
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {attendanceStats?.present || 0} present,{" "}
              {attendanceStats?.absent || 0} absent
            </Box>
          </CardContent>
        </Card>

        <Card
          className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }}
          onClick={() => navigate("/principal/approvals")}
        >
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Pending Actions
            </CardTitle>
            <ErrorIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pendingCount}</Box>
            {pendingCount > 0 && (
              <Badge variant="destructive" sx={{ mt: 1 }}>
                Needs attention
              </Badge>
            )}
            {pendingCount === 0 && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>All clear</Box>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Middle Section: Recent Activity and Alerts */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {/* Recent Communications */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ChatIcon sx={{ height: 20, width: 20 }} />
              Recent Communications
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {communicationsError ? (
              <ErrorState
                error={communicationsError}
                title="Failed to load communications"
                message="Unable to load recent communications."
                sx={{ minHeight: '100px' }}
              />
            ) : recentCommunications && recentCommunications.length > 0 ? (
              recentCommunications.slice(0, 5).map((comm) => (
                <Box
                  key={comm.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {comm.subject || "No subject"}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {comm.channel} •{" "}
                      {format(new Date(comm.created_at), "MMM d")}
                    </Box>
                  </Box>
                  <Badge
                    variant={comm.status === "sent" ? "default" : "secondary"}
                    sx={{ ml: 1 }}
                  >
                    {comm.status}
                  </Badge>
                </Box>
              ))
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                No recent communications
              </Box>
            )}
            <Button
              variant="ghost"
              size="sm"
              sx={{ width: '100%', mt: 1 }}
              onClick={() => navigate("/communication")}
            >
              View All Messages <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>

        {/* Upcoming Events */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
              Upcoming Events
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {eventsError ? (
              <ErrorState
                error={eventsError}
                title="Failed to load events"
                message="Unable to load upcoming events."
                sx={{ minHeight: '100px' }}
              />
            ) : upcomingEvents && upcomingEvents.length > 0 ? (
              upcomingEvents.slice(0, 3).map((event) => (
                <Box key={event.id} sx={{ fontSize: '0.875rem' }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{event.title}</Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {format(new Date(event.start_date), "MMM d, yyyy")}
                    {event.event_type && ` • ${event.event_type}`}
                  </Box>
                </Box>
              ))
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                No upcoming events
              </Box>
            )}
            <Button
              variant="ghost"
              size="sm"
              sx={{ width: '100%', mt: 1 }}
              onClick={() => navigate("/calendar")}
            >
              View Calendar <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>

        {/* System Alerts & Overdue Fees */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <NotificationsIcon sx={{ height: 20, width: 20 }} />
              Alerts & Warnings
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {systemAlerts && systemAlerts.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {systemAlerts.map((alert, idx) => (
                  <Box key={idx} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: '0.875rem' }}>
                    <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main', mt: 0.25 }} />
                    <Box sx={{ flex: 1 }}>
                      <p>{alert.message}</p>
                      {alert.action && (
                        <Button
                          variant="link"
                          size="sm"
                          sx={{ height: 'auto', p: 0, fontSize: '0.75rem' }}
                          onClick={() => navigate(alert.action!)}
                        >
                          Click here to set up
                        </Button>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            )}

            {overdueFees && overdueFees.count > 0 && (
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: '0.875rem', pt: 1, borderTop: 1, borderColor: 'divider' }}>
                <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'error.main', mt: 0.25 }} />
                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {overdueFees.count} overdue invoice
                    {overdueFees.count !== 1 ? "s" : ""}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Total: {formatCurrency(overdueFees.total)}
                  </Box>
                  <Button
                    variant="link"
                    size="sm"
                    sx={{ height: 'auto', p: 0, fontSize: '0.75rem' }}
                    onClick={() => navigate("/finance/invoices?status=overdue")}
                  >
                    View overdue fees
                  </Button>
                </Box>
              </Box>
            )}

            {(!systemAlerts || systemAlerts.length === 0) &&
              (!overdueFees || overdueFees.count === 0) && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <p>No alerts at this time</p>
                </Box>
              )}
          </CardContent>
        </Card>
      </Box>

      {/* Bottom Section: Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks and shortcuts</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 1.5 }}>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/staff?action=invite")}
            >
              <PersonAddIcon sx={{ height: 20, width: 20 }} />
              <span>Invite Staff</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/students?action=add")}
            >
              <AddIcon sx={{ height: 20, width: 20 }} />
              <span>Add Student</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/communication?action=compose")}
            >
              <ChatIcon sx={{ height: 20, width: 20 }} />
              <span>Send Announcement</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/reports")}
            >
              <DescriptionIcon sx={{ height: 20, width: 20 }} />
              <span>View Reports</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
              onClick={() => navigate("/settings")}
            >
              <SettingsIcon sx={{ height: 20, width: 20 }} />
              <span>Settings</span>
            </Button>
          </Box>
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
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {assessments
                  .filter(
                    (a) =>
                      a.workflow_status === "exam_verified" && !a.released_at
                  )
                  .slice(0, 5)
                  .map((assessment) => (
                    <Box
                      key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {assessment.class_sections?.name} •{" "}
                          {assessment.courses?.name}
                        </Box>
                      </div>
                      <Button
                        size="sm"
                        onClick={() =>
                          navigate(`/grades/assessment/${assessment.id}`)
                        }
                      >
                        Review & Release
                      </Button>
                    </Box>
                  ))}
              </Box>
              <Button
                variant="outline"
                sx={{ width: '100%', mt: 2 }}
                onClick={() => navigate("/principal/grade-release")}
              >
                View All Pending Releases
              </Button>
            </CardContent>
          </Card>
        )}
    </Box>
  );
}
