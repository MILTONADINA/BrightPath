/**
 * HOD Dashboard - Enhanced with real department data
 * Department-level oversight and management
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { onActivate } from "@/lib/a11y/activate";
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
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Box from "@mui/material/Box";

export default function HODDashboardNew() {
  const navigate = useNavigate();
  const {
    data: department,
    isLoading: deptLoading,
    error: deptError,
    refetch: refetchDepartment,
  } = useHODDepartment();
  const {
    data: stats,
    isLoading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useDepartmentStats(department?.id);

  if (deptLoading || statsLoading) {
    return <LoadingSpinner size="lg" text="Loading department data..." />;
  }

  // INV-TRUTH-001: neither a failed department read nor failed stats read is a
  // genuine unassigned department / four zero KPIs; keep outages retryable.
  const readError = deptError ?? statsError;
  if (readError) {
    return <ErrorState error={readError} retry={() => { void Promise.all([refetchDepartment(), refetchStats()]); }} />;
  }

  if (!department) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="Department Dashboard"
          description="HOD access requires department assignment"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            You have not been assigned to a department yet. Please contact your Principal or Administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  const statCards = [
    {
      label: "Department Staff",
      value: stats?.staffCount ?? 0,
      icon: PeopleIcon,
      color: "text-primary",
      action: () => { void navigate("/hod/department-staff"); }
    },
    {
      label: "Active Courses",
      value: stats?.coursesCount ?? 0,
      icon: MenuBookIcon,
      color: "text-accent",
      action: () => { void navigate("/hod/department-courses"); }
    },
    {
      label: "Pending Verification",
      value: stats?.pendingGrades ?? 0,
      icon: ErrorIcon,
      color: "text-warning",
      action: () => { void navigate("/hod/department-grades"); }
    },
    {
      label: "Pass Rate",
      value: `${stats?.passRate ?? 0}%`,
      icon: TrendingUpIcon,
      color: "text-success"
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title={`${department.name} Department`}
        description={`${department.type || 'Academic'} • ${department.code}`}
      />

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat, index) => (
          <Card
            key={index}
            sx={stat.action ? { cursor: 'pointer', transition: 'border-color 150ms', '&:hover': { borderColor: 'primary.main' } } : {}}
            onClick={() => stat.action?.()} role="button" tabIndex={0} onKeyDown={onActivate(() => stat.action?.())}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MenuBookIcon sx={{ height: 20, width: 20 }} />
              Department Courses
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Manage courses, syllabi, and teaching assignments for {department.name}
            </Box>
            <Button onClick={() => { void navigate("/hod/department-courses"); }} sx={{ width: '100%' }}>
              View Courses
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20 }} />
              Grade Verification
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {stats?.pendingGrades ?? 0} grade records awaiting HOD verification
            </Box>
            <Button
              onClick={() => { void navigate("/hod/department-grades"); }}
              sx={{ width: '100%' }}
              variant={stats?.pendingGrades ? "default" : "outline"}
            >
              {stats?.pendingGrades ? "Verify Grades" : "View Grades"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
              Department Communications
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Send announcements and messages to department staff and students
            </Box>
            <Button onClick={() => { void navigate("/hod/department-communications"); }} sx={{ width: '100%' }}>
              Communications
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SecurityIcon sx={{ height: 20, width: 20 }} />
              Department Delegations
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Grant permissions to other staff when you're unavailable
            </Box>
            <Button onClick={() => { void navigate("/hod/delegations"); }} sx={{ width: '100%' }} variant="outline">
              Manage Delegations
            </Button>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
