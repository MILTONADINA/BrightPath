/**
 * HOD Dashboard - Enhanced with real department data
 * Department-level oversight and management
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { useNavigate } from "react-router-dom";
import { useHODDepartment } from "@/hooks/useHODDepartment";
import { useDepartmentStats } from "@/hooks/useDepartmentStats";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function HODDashboardNew() {
  const navigate = useNavigate();
  const { data: department, isLoading: deptLoading } = useHODDepartment();
  const { data: stats, isLoading: statsLoading } = useDepartmentStats(department?.id);
  
  if (deptLoading || statsLoading) {
    return <LoadingSpinner size="lg" text="Loading department data..." />;
  }

  if (!department) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Department Dashboard"
          description="HOD access requires department assignment"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            You have not been assigned to a department yet. Please contact your Principal or Administrator.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const statCards = [
    { 
      label: "Department Staff", 
      value: stats?.staffCount || 0, 
      icon: PeopleIcon, 
      color: "text-primary",
      action: () => navigate("/hod/department-staff")
    },
    { 
      label: "Active Courses", 
      value: stats?.coursesCount || 0, 
      icon: MenuBookIcon, 
      color: "text-accent",
      action: () => navigate("/hod/department-courses")
    },
    { 
      label: "Pending Verification", 
      value: stats?.pendingGrades || 0, 
      icon: ErrorIcon, 
      color: "text-warning",
      action: () => navigate("/hod/department-grades")
    },
    { 
      label: "Pass Rate", 
      value: `${stats?.passRate || 0}%`, 
      icon: TrendingUpIcon, 
      color: "text-success"
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${department.name} Department`}
        description={`${department.type || 'Academic'} • ${department.code}`}
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card 
            key={index} 
            className={stat.action ? "cursor-pointer hover:border-primary transition-colors" : ""}
            onClick={stat.action}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MenuBookIcon className="h-5 w-5" />
              Department Courses
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Manage courses, syllabi, and teaching assignments for {department.name}
            </p>
            <Button onClick={() => navigate("/hod/department-courses")} className="w-full">
              View Courses
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircleIcon className="h-5 w-5" />
              Grade Verification
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {stats?.pendingGrades || 0} assessments awaiting HOD verification
            </p>
            <Button 
              onClick={() => navigate("/hod/department-grades")} 
              className="w-full"
              variant={stats?.pendingGrades ? "default" : "outline"}
            >
              {stats?.pendingGrades ? "Verify Grades" : "View Grades"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarTodayIcon className="h-5 w-5" />
              Department Communications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Send announcements and messages to department staff and students
            </p>
            <Button onClick={() => navigate("/hod/department-communications")} className="w-full">
              Communications
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SecurityIcon className="h-5 w-5" />
              Department Delegations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Grant permissions to other staff when you're unavailable
            </p>
            <Button onClick={() => navigate("/hod/delegations")} className="w-full" variant="outline">
              Manage Delegations
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
