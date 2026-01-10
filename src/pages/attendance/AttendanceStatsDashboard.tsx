/**
 * Attendance Stats Dashboard
 * View attendance statistics across the school
 */

import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useSchoolAttendanceStats } from "@/hooks/useAttendanceStats";
import { useTranslation } from "react-i18next";

export default function AttendanceStatsDashboard() {
  const { t } = useTranslation('pages');
  const { data: stats, isLoading, error: statsError } = useSchoolAttendanceStats();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedStats = stats || { present: 0, absent: 0, late: 0, excused: 0, total: 0, attendanceRate: 0 };

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance Statistics" description="View attendance statistics across the school" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Records</CardTitle>
            <EventAvailableIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.total}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Present</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.present}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Absent</CardTitle>
            <CancelIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{typedStats.absent}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Late</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{typedStats.late}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Attendance Rate</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <div className="text-center">
            <div className="text-5xl font-bold text-green-600">{typedStats.attendanceRate.toFixed(1)}%</div>
            <p className="text-muted-foreground mt-2">Overall school attendance rate</p>
          </div>
          <Progress value={typedStats.attendanceRate} className="h-4" />
          <div className="grid gap-4 md:grid-cols-4">
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">{typedStats.present}</div>
              <p className="text-sm text-muted-foreground">Present</p>
            </div>
            <div className="text-center p-4 bg-red-50 rounded-lg">
              <div className="text-2xl font-bold text-red-600">{typedStats.absent}</div>
              <p className="text-sm text-muted-foreground">Absent</p>
            </div>
            <div className="text-center p-4 bg-yellow-50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-600">{typedStats.late}</div>
              <p className="text-sm text-muted-foreground">Late</p>
            </div>
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{typedStats.excused}</div>
              <p className="text-sm text-muted-foreground">Excused</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
