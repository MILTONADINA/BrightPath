import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, BookOpen, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSchoolStats } from "@/hooks/use-school-stats";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

export default function AdminDashboard() {
  const { data: stats, isLoading } = useSchoolStats();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  const statItems = [
    {
      label: "Total Students",
      value: stats?.totalStudents.toString() || "0",
      icon: Users,
      color: "text-primary",
    },
    {
      label: "Staff Members",
      value: stats?.totalStaff.toString() || "0",
      icon: Users,
      color: "text-accent",
    },
    {
      label: "Active Terms",
      value: stats?.activeTerms.toString() || "0",
      icon: BookOpen,
      color: "text-success",
    },
    {
      label: "Pending Invites",
      value: stats?.pendingInvites.toString() || "0",
      icon: UserPlus,
      color: "text-warning",
    },
  ];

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
          <CardContent className="space-y-2">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Add students, staff, and configure your school structure.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs sm:text-sm text-muted-foreground">
              No recent activity
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
