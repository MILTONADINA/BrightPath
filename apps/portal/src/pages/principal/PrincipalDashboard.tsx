/**
 * Principal Dashboard
 * Comprehensive dashboard for school principals with real-time data
 */

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SettingsIcon from "@mui/icons-material/Settings";
import Box from "@mui/material/Box";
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
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { formatCurrency as formatMoneyByCode } from "@/lib/utils";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { format } from "date-fns";
import { usePrincipalDashboard } from "@/hooks/usePrincipalDashboard";
import { PrincipalStatsGrid } from "@/components/principal/PrincipalStatsGrid";
import { formatDbDate } from "@/lib/db-calendar-date";

export default function PrincipalDashboard() {
  const navigate = useNavigate();

  const {
    isLoading,
    criticalError,
    totalStudents,
    totalStaff,
    attendanceRate,
    attendancePresent,
    attendanceAbsent,
    attendanceRestricted,
    feeCollectionRate,
    pendingCount,
    assessments,
    recentCommunications,
    communicationsError,
    upcomingEvents,
    eventsError,
    systemAlerts,
    alertsError,
    overdueFees,
    overdueFeesError,
  } = usePrincipalDashboard();
  const { formatCurrency: formatTenantMoney } = useTenantConfig();

  // /finance/overdue-fees narrows its aggregate to ONE currency and returns
  // which. `formatCurrency(total)` defaults the second argument to KES, so a
  // Nigerian school's naira debt was labelled "KSh" on the principal's own
  // dashboard. Fall back to the tenant's configured formatter — never to a
  // hard-coded unit — when the server names none.
  const formatOverdue = (amount: unknown) =>
    overdueFees?.currency
      ? formatMoneyByCode(amount, overdueFees.currency)
      : formatTenantMoney(amount);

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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Principal Dashboard"
        description="Mission control for your school operations"
      />

      <PrincipalStatsGrid
        totalStudents={totalStudents}
        totalStaff={totalStaff}
        feeCollectionRate={feeCollectionRate}
        attendanceRate={attendanceRate}
        attendancePresent={attendancePresent}
        attendanceAbsent={attendanceAbsent}
        attendanceRestricted={attendanceRestricted}
        pendingCount={pendingCount}
        onNavigate={(e) => { void navigate(e); }}
      />

      {/* Middle Section: Recent Activity and Alerts */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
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
              <ErrorState error={communicationsError} title="Failed to load communications" message="Unable to load recent communications." sx={{ minHeight: '100px' }} />
            ) : recentCommunications && recentCommunications.length > 0 ? (
              recentCommunications.slice(0, 5).map((comm) => (
                <Box key={comm.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{comm.subject || "No subject"}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {comm.channel} • {format(new Date(comm.created_at), "MMM d")}
                    </Box>
                  </Box>
                  <Badge variant={comm.status === "sent" ? "default" : "secondary"} sx={{ ml: 1 }}>{comm.status}</Badge>
                </Box>
              ))
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent communications</Box>
            )}
            <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => { void navigate("/communication"); }}>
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
              <ErrorState error={eventsError} title="Failed to load events" message="Unable to load upcoming events." sx={{ minHeight: '100px' }} />
            ) : upcomingEvents && upcomingEvents.length > 0 ? (
              upcomingEvents.slice(0, 3).map((event) => (
                <Box key={event.id} sx={{ fontSize: '0.875rem' }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{event.title}</Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {formatDbDate(event.start_date, "MMM d, yyyy")}
                    {event.event_type && ` • ${event.event_type}`}
                  </Box>
                </Box>
              ))
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No upcoming events</Box>
            )}
            <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => { void navigate("/calendar"); }}>
              View Calendar <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>

        {/* System Alerts & Overdue Fees */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <NotificationsIcon sx={{ height: 20, width: 20 }} />
              Alerts &amp; Warnings
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {alertsError || overdueFeesError ? (
              <ErrorState error={alertsError || overdueFeesError} title="Alerts unavailable" message="Unable to verify system alerts and overdue fees." />
            ) : (<>
            {systemAlerts && systemAlerts.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {systemAlerts.map((alert, idx) => (
                  <Box key={idx} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: '0.875rem' }}>
                    <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main', mt: 0.25 }} />
                    <Box sx={{ flex: 1 }}>
                      <p>{alert.message}</p>
                      {alert.action && (
                        <Button variant="link" size="sm" sx={{ height: 'auto', p: 0, fontSize: '0.75rem' }} onClick={() => { void navigate(alert.action!); }}>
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
                    {overdueFees.count} overdue invoice{overdueFees.count !== 1 ? "s" : ""}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Total: {formatOverdue(overdueFees.total)}
                  </Box>
                  <Button variant="link" size="sm" sx={{ height: 'auto', p: 0, fontSize: '0.75rem' }} onClick={() => { void navigate("/finance/invoices?status=overdue"); }}>
                    View overdue fees
                  </Button>
                </Box>
              </Box>
            )}
            {(!systemAlerts || systemAlerts.length === 0) && (!overdueFees || overdueFees.count === 0) && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                <p>No alerts at this time</p>
              </Box>
            )}
            </>)}
          </CardContent>
        </Card>
      </Box>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks and shortcuts</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(5, 1fr)' }, display: 'grid', gap: 1.5 }}>
            <Button variant="outline" sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => { void navigate("/staff?action=invite"); }}>
              <PersonAddIcon sx={{ height: 20, width: 20 }} /><span>Invite Staff</span>
            </Button>
            <Button variant="outline" sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => { void navigate("/students?action=new"); }}>
              <AddIcon sx={{ height: 20, width: 20 }} /><span>Add Student</span>
            </Button>
            <Button variant="outline" sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => { void navigate("/communication?action=compose"); }}>
              <ChatIcon sx={{ height: 20, width: 20 }} /><span>Send Announcement</span>
            </Button>
            <Button variant="outline" sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => { void navigate("/reports"); }}>
              <DescriptionIcon sx={{ height: 20, width: 20 }} /><span>View Reports</span>
            </Button>
            <Button variant="outline" sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }} onClick={() => { void navigate("/settings"); }}>
              <SettingsIcon sx={{ height: 20, width: 20 }} /><span>Settings</span>
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Grade Release Workflow */}
      {assessments &&
        assessments.filter((a) => a.status === "verified").length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Grade Release Workflow</CardTitle>
              <CardDescription>Assessments ready for final release</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {assessments
                  .filter((a) => a.status === "verified")
                  .slice(0, 5)
                  .map((assessment) => {
                    // GET /assessments includes `classes` + `subjects` relations
                    // (not `courses`); read the subject name off the raw row.
                    const subjectName = (
                      assessment as { subjects?: { name?: string } | null }
                    ).subjects?.name;
                    const meta = [assessment.classes?.name, subjectName]
                      .filter(Boolean)
                      .join(" • ");
                    return (
                      <Box key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{meta}</Box>
                        </div>
                        <Button size="sm" onClick={() => { void navigate(`/grades/assessment/${assessment.id}`); }}>Review &amp; Release</Button>
                      </Box>
                    );
                  })}
              </Box>
              <Button variant="outline" sx={{ width: '100%', mt: 2 }} onClick={() => { void navigate("/principal/grade-release"); }}>
                View All Pending Releases
              </Button>
            </CardContent>
          </Card>
        )}
    </Box>
  );
}
