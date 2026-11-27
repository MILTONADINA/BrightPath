import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import BadgeIcon from "@mui/icons-material/Badge";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSchoolStats } from "@/hooks/useSchoolStats";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { fetchAdminRecentActivity, type ActivityLog } from "@/lib/api/admin";
import { SetupChecklist } from "@/components/dashboard/SetupChecklist";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import CircularProgress from "@mui/material/CircularProgress";

export default function AdminDashboard() {
  const { data: stats, isLoading: statsLoading, error: statsError } = useSchoolStats();
  const navigate = useNavigate();

  const { data: recentActivity, isLoading: activityLoading, error: activityError } = useQuery({
    queryKey: ['admin-recent-activity'],
    queryFn: () => fetchAdminRecentActivity(5)
  });

  if (statsLoading) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", height: "60vh", gap: 2 }}>
        <CircularProgress size={40} sx={{ color: "text.primary" }} />
        <Typography variant="body2" color="text.secondary">
          Loading dashboard...
        </Typography>
      </Box>
    );
  }

  if (statsError || !stats) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" icon={<ErrorOutlineIcon />}>
          <AlertTitle>Error</AlertTitle>
          Failed to load dashboard statistics. Please try refreshing the page.
        </Alert>
        <Button
          variant="contained"
          onClick={() => window.location.reload()}
          sx={{ mt: 2, textTransform: "none" }}
        >
          Retry
        </Button>
      </Box>
    );
  }

  const displayStats = stats;

  const statItems = [
    {
      label: "Total Students",
      value: displayStats.totalStudents.toString(),
      icon: SchoolIcon,
      color: "text.primary",
    },
    {
      label: "Staff Members",
      value: displayStats.totalStaff.toString(),
      icon: BadgeIcon,
      color: "text.primary",
    },
    {
      label: "Active Classes",
      value: displayStats.totalClasses.toString(),
      icon: MenuBookIcon,
      color: "text.primary",
    },
    {
      label: "Pending Invites",
      value: displayStats.pendingInvites.toString(),
      icon: PersonAddIcon,
      color: "text.primary",
    },
  ];

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 2, sm: 3 } }}>
      <PageHeader
        title="Admin Dashboard"
        description="School setup and user management"
      />

      {/* Stats grid */}
      <Box
        sx={{
          display: "grid",
          gap: { xs: 1.5, sm: 2 },
          gridTemplateColumns: { xs: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
        }}
      >
        {statItems.map((stat, index) => (
          <Card key={index}>
            <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }} noWrap>
                  {stat.label}
                </Typography>
                <stat.icon sx={{ fontSize: { xs: 18, sm: 20 }, color: stat.color, flexShrink: 0 }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: "1.25rem", sm: "1.5rem" } }}>
                {stat.value}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Setup Checklist */}
      <SetupChecklist />

      {/* Quick Actions + Recent Activity */}
      <Box
        sx={{
          display: "grid",
          gap: { xs: 1.5, sm: 2 },
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
        }}
      >
        {/* Quick Actions */}
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              Quick Actions
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Add students, staff, and configure your school structure.
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                gap: 1,
              }}
            >
              <Button
                variant="outlined"
                startIcon={<PersonAddIcon />}
                onClick={() => { void navigate("/students?action=new"); /* navigate result is handled by the router */ }}
                sx={{ textTransform: "none", justifyContent: "flex-start" }}
              >
                Add Student
              </Button>
              <Button
                variant="outlined"
                startIcon={<PeopleIcon />}
                onClick={() => { void navigate("/staff?action=invite"); /* navigate result is handled by the router */ }}
                sx={{ textTransform: "none", justifyContent: "flex-start" }}
              >
                Invite Staff
              </Button>
              <Button
                variant="outlined"
                startIcon={<MenuBookIcon />}
                onClick={() => { void navigate("/settings"); /* navigate result is handled by the router */ }}
                sx={{ textTransform: "none", justifyContent: "flex-start" }}
              >
                School Settings
              </Button>
            </Box>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
              Recent Activity
            </Typography>
            {activityLoading ? (
              <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
                <CircularProgress size={28} sx={{ color: "text.primary" }} />
              </Box>
            ) : activityError ? (
              <Typography variant="body2" color="error.main">
                Failed to load activity.
              </Typography>
            ) : !recentActivity || recentActivity.length === 0 ? (
              <Box sx={{ textAlign: "center", py: 3 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  No recent activity yet.
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Activity will appear here as you add students, staff, and configure your school.
                </Typography>
              </Box>
            ) : (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                {recentActivity.map((log: ActivityLog) => (
                  <Box
                    key={log.id}
                    sx={{
                      pb: 1.5,
                      borderBottom: 1,
                      borderColor: "divider",
                      "&:last-child": { borderBottom: 0, pb: 0 },
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {log.event_type.replace(/_/g, " ")}
                    </Typography>
                    <Box sx={{ display: "flex", justifyContent: "space-between", mt: 0.25 }}>
                      <Typography variant="caption" color="text.secondary">
                        {log.description || log.severity}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {format(new Date(log.created_at), "MMM d, HH:mm")}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
