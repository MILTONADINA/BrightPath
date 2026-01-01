import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import BadgeIcon from "@mui/icons-material/Badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSchoolStats } from "@/hooks/use-school-stats";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

export default function AdminDashboard() {
  const { data: stats, isLoading, error } = useSchoolStats();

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

  // Fetch recent security audit logs for activity feed
  const { data: recentActivity } = useQuery({
    queryKey: ['admin-recent-activity'],
    queryFn: async () => {
      const { data } = await supabase
        .from('security_audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);
      return data || [];
    }
  });

  const navigate = useNavigate();

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="School setup and user management"
      />

      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {statItems.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground truncate pr-2">
                {stat.label}
              </CardTitle>
              <stat.icon
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${stat.color}`}
              />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-3 sm:gap-4 grid-cols-1 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs sm:text-sm text-muted-foreground mb-4">
              Add students, staff, and configure your school structure.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => navigate('/students?action=new')}>
                <PersonAddIcon className="mr-2 h-4 w-4" /> Add Student
              </Button>
              <Button variant="outline" onClick={() => navigate('/staff?action=invite')}>
                <PeopleIcon className="mr-2 h-4 w-4" /> Invite Staff
              </Button>
              <Button variant="outline" onClick={() => navigate('/settings')}>
                <MenuBookIcon className="mr-2 h-4 w-4" /> School Settings
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentActivity && recentActivity.length > 0 ? (
              <div className="space-y-4">
                {recentActivity.map((log) => (
                  <div key={log.id} className="flex flex-col space-y-1 pb-2 border-b last:border-0 border-border">
                    <span className="text-sm font-medium">{log.action}</span>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{log.entity_type}</span>
                      <span>{format(new Date(log.created_at), 'MMM d, HH:mm')}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-muted-foreground">
                No recent activity recorded.
              </p>
            )}

          </CardContent>
        </Card>
      </div>
    </div>
  );
}
