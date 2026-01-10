/**
 * Attendance Reports
 * View school-wide attendance statistics and reports
 */

import { useState, useMemo } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSchoolAttendanceStats, useAttendanceTrends, type AttendanceStats } from "@/hooks/useAttendanceStats";
import { useAuth } from "@/contexts/AuthContext";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { useTranslation } from "react-i18next";

interface TrendDataPoint {
  date: string;
  displayDate: string;
  attendanceRate: number;
  present: number;
  absent: number;
}

export default function AttendanceReports() {
  const { t } = useTranslation('pages');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const { data: stats, isLoading, error: statsError } = useSchoolAttendanceStats(selectedDate);
  const { profile, error: authError } = useAuth();

  // Use existing hook instead of inline query
  const { data: trendData, isLoading: trendDataLoading, error: trendDataError } = useAttendanceTrends(profile?.school_id, 7);

  // Calculate average attendance rate for the week
  const weeklyAverage = useMemo(() => {
    if (!trendData || trendData.length === 0) return 0;
    const validDays = trendData.filter((d) => d.present > 0 || d.absent > 0);
    if (validDays.length === 0) return 0;
    const sum = validDays.reduce((acc, d) => acc + d.attendanceRate, 0);
    return Math.round((sum / validDays.length) * 10) / 10;
  }, [trendData]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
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
  const typedStats = (stats || { present: 0, absent: 0, late: 0, excused: 0, total: 0, attendanceRate: 0 }) as AttendanceStats;

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance Reports" description="View school-wide attendance statistics" />

      <div className="flex gap-4 items-end">
        <div className="space-y-2">
          <Label>Select Date</Label>
          <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="w-[200px]" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-5">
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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Excused</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{typedStats.excused}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{(typedStats.attendanceRate * 100).toFixed(1)}%</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily Summary</CardTitle>
            <CardDescription>Attendance breakdown for {selectedDate}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Total Students</span>
                <span className="font-bold">{typedStats.total}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Present</span>
                <span className="font-bold text-green-600">{typedStats.present} ({typedStats.total > 0 ? ((typedStats.present / typedStats.total) * 100).toFixed(1) : 0}%)</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Absent</span>
                <span className="font-bold text-red-600">{typedStats.absent} ({typedStats.total > 0 ? ((typedStats.absent / typedStats.total) * 100).toFixed(1) : 0}%)</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Late Arrivals</span>
                <span className="font-bold text-yellow-600">{typedStats.late}</span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>7-Day Trend</CardTitle>
            <CardDescription>
              Attendance rate over the past week
              {weeklyAverage > 0 && ` • Average: ${weeklyAverage}%`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {trendsLoading ? (
              <div className="flex items-center justify-center h-[200px]">
                <CircularProgress className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : trendData && trendData.some((d) => d.present > 0 || d.absent > 0) ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="displayDate"
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => `${value}%`}
                    className="text-muted-foreground"
                  />
                  <Tooltip
                    formatter={(value: number) => [`${value}%`, "Attendance Rate"]}
                    labelFormatter={(label) => `Day: ${label}`}
                    contentStyle={{
                      backgroundColor: "hsl(var(--background))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="attendanceRate"
                    name="Attendance Rate"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--primary))", strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <TrendingUpIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>No attendance data available for the past 7 days</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
