import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "./TrendChart";
import { AttendanceStatsCard } from "./AttendanceStatsCard";
import { AttendanceAlertsCard } from "./AttendanceAlertsCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { UserCheck, UserX, Clock, AlertTriangle } from "lucide-react";

export function AttendanceAnalytics() {
  const { data: analytics, isLoading, error } = useAdvancedAnalytics();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load attendance analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-6">
      {/* Overview Stats */}
      <div className="grid gap-5 sm:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Overall Attendance</CardTitle>
            <UserCheck className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">92.3%</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              +1.2% from last week
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Absent Today</CardTitle>
            <UserX className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">23</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Out of 850 students
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Late Arrivals</CardTitle>
            <Clock className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">15</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              -5 from yesterday
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Chronic Absence</CardTitle>
            <AlertTriangle className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">8</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Students below 80%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 sm:gap-5 grid-cols-1 md:grid-cols-2">
        <TrendChart
          title="Weekly Attendance Trend"
          data={[
            { month: "Mon", value: 93 },
            { month: "Tue", value: 91 },
            { month: "Wed", value: 94 },
            { month: "Thu", value: 92 },
            { month: "Fri", value: 89 },
          ]}
        />
        <AttendanceStatsCard />
      </div>

      {/* Alerts */}
      <AttendanceAlertsCard />
    </div>
  );
}