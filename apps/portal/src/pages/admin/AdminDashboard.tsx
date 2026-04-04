import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import BadgeIcon from "@mui/icons-material/Badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSchoolStats } from "@/hooks/useSchoolStats";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { fetchAdminRecentActivity, type ActivityLog } from "@/lib/api/admin";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import Box from "@mui/material/Box";
import { SetupChecklist } from "@/components/dashboard/SetupChecklist";

export default function AdminDashboard() {
  const { data: stats, isLoading: statsLoading, error: statsError } = useSchoolStats();
  const navigate = useNavigate();

  // Fetch recent security audit logs for activity feed
  const { data: recentActivity, isLoading: activityLoading, error: activityError } = useQuery({
    queryKey: ['admin-recent-activity'],
    queryFn: () => fetchAdminRecentActivity(5)
  });

  // Handle loading state for stats (critical for dashboard usage)
  if (statsLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  // Handle error state
  if (statsError) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert variant="destructive">
          <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            Failed to load dashboard statistics. Please try refreshing the page.
          </AlertDescription>
        </Alert>
        <Button sx={{ mt: 2 }} onClick={() => window.location.reload()}>
          Retry
        </Button>
      </Box>
    );
  }

  // Show dashboard with default stats if data is unavailable (no school_id, error, or still loading after reasonable time)
  const displayStats = stats || {
    totalStudents: 0,
    totalStaff: 0,
    activeTerms: 0,
    pendingInvites: 0,
  };

  const statItems = [
    {
      label: "Total Students",
      value: displayStats.totalStudents.toString(),
      icon: SchoolIcon,
      color: "text-primary",
    },
    {
      label: "Staff Members",
      value: displayStats.totalStaff.toString(),
      icon: BadgeIcon,
      color: "text-accent",
    },
    {
      label: "Active Terms",
      value: displayStats.activeTerms.toString(),
      icon: MenuBookIcon,
      color: "text-success",
    },
    {
      label: "Pending Invites",
      value: displayStats.pendingInvites.toString(),
      icon: PersonAddIcon,
      color: "text-warning",
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 3 } }}>
      <PageHeader
        title="Admin Dashboard"
        description="School setup and user management"
      />

      <Box sx={{ display: 'grid', gap: { xs: 1.5, sm: 2 }, gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(4, 1fr)' } }}>
        {statItems.map((stat, index) => (
          <Card key={index}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', pb: 1, gap: 0 }}>
              <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', pr: 1 }}>
                {stat.label}
              </CardTitle>
              <stat.icon
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${stat.color}`}
              />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Setup Checklist — shown for newly created schools */}
      <SetupChecklist />

      <Box sx={{ display: 'grid', gap: { xs: 1.5, sm: 2 }, gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(2, 1fr)' } }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { sm: '1.125rem' } }}>
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: 2 }}>
              Add students, staff, and configure your school structure.
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
              <Button variant="outline" onClick={() => navigate('/students?action=new')}>
                <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} /> Add Student
              </Button>
              <Button variant="outline" onClick={() => navigate('/staff?action=invite')}>
                <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} /> Invite Staff
              </Button>
              <Button variant="outline" onClick={() => navigate('/settings')}>
                <MenuBookIcon sx={{ mr: 1, height: 16, width: 16 }} /> School Settings
              </Button>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: { sm: '1.125rem' } }}>
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activityLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                <LoadingSpinner />
              </Box>
            ) : activityError ? (
               <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>Failed to load activity.</Box>
            ) : recentActivity && recentActivity.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {recentActivity.map((log: ActivityLog) => (
                  <Box key={log.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, pb: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{log.action}</Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
                      <span>{log.entity_type}</span>
                      <span>{format(new Date(log.created_at), 'MMM d, HH:mm')}</span>
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                No recent activity recorded.
              </Box>
            )}

          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
