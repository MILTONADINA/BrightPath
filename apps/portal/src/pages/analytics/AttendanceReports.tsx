/**
 * Attendance Reports
 * View school-wide attendance statistics and reports
 */

import { useEffect, useState, useMemo } from "react";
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
import { useSchoolAttendanceStats, useAttendanceTrends, type SchoolAttendanceStats } from "@/hooks/useAttendanceStats";
import { useHasSchoolWideAttendanceRole } from "@/hooks/useSchoolWideAttendanceAccess";
import { SchoolWideAttendanceNotice } from "@/components/attendance/SchoolWideAttendanceNotice";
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

import Box from "@mui/material/Box";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";

export default function AttendanceReports() {
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [selectedDate, setSelectedDate] = useState("");
  const hasSchoolWideRole = useHasSchoolWideAttendanceRole();
  const { data: stats, isLoading, error, } = useSchoolAttendanceStats(selectedDate);
  const { profile, } = useAuth();

  useEffect(() => {
    if (!configLoading && !selectedDate) {
      // INV-TIME-001: the report filter addresses attendance_records.date
      // (@db.Date), so UTC/device day boundaries are not authoritative.
      setSelectedDate(tenantToday(locale.timezone));
    }
  }, [configLoading, locale.timezone, selectedDate]);

  // Use existing hook instead of inline query
  const {
    data: trendData,
    isLoading: trendsLoading,
    isError: trendsError,
    error: trendError,
    refetch: refetchTrends,
  } = useAttendanceTrends(profile?.school_id ?? undefined, 7);

  // Calculate average attendance rate for the week
  const weeklyAverage = useMemo(() => {
    if (!trendData || trendData.length === 0) return null;
    const validDays = trendData.filter((d) => d.attendanceRate !== null && (d.present > 0 || d.absent > 0));
    if (validDays.length === 0) return null;
    const sum = validDays.reduce((acc, d) => acc + (d.attendanceRate ?? 0), 0);
    return Math.round((sum / validDays.length) * 10) / 10;
  }, [trendData]);

  // INV-TENANCY-020: school-wide figures are leadership-only; other roles get the notice, no request and no error.
  if (!hasSchoolWideRole) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Attendance Reports" description="View school-wide attendance statistics" />
        <SchoolWideAttendanceNotice />
      </Box>
    );
  }

  if (isLoading || configLoading || !selectedDate) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
  const typedStats = (stats || { present: 0, absent: 0, late: 0, excused: 0, total: 0, attendanceRate: null }) as SchoolAttendanceStats;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Attendance Reports" description="View school-wide attendance statistics" />

      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-end' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Select Date</Label>
          <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} sx={{ width: '200px' }} />
        </Box>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.present}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent</CardTitle>
            <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.absent}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Late</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{typedStats.late}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Excused</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{typedStats.excused}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Attendance Rate</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.attendanceRate === null ? 'No data' : `${typedStats.attendanceRate.toFixed(1)}%`}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle>Daily Summary</CardTitle>
            <CardDescription>Attendance breakdown for {selectedDate}</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Total Students</Box>
                <Box component="span" sx={{ fontWeight: 700 }}>{typedStats.total}</Box>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Present</Box>
                <Box component="span" sx={{ fontWeight: 700, color: 'success.main' }}>{typedStats.present} ({typedStats.total > 0 ? ((typedStats.present / typedStats.total) * 100).toFixed(1) : 0}%)</Box>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Absent</Box>
                <Box component="span" sx={{ fontWeight: 700, color: 'error.main' }}>{typedStats.absent} ({typedStats.total > 0 ? ((typedStats.absent / typedStats.total) * 100).toFixed(1) : 0}%)</Box>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Late Arrivals</Box>
                <Box component="span" sx={{ fontWeight: 700, color: 'warning.main' }}>{typedStats.late}</Box>
              </Box>
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>7-Day Trend</CardTitle>
            <CardDescription>
              Attendance rate over the past week
              {weeklyAverage !== null && ` • Average: ${weeklyAverage}%`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {trendsLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px' }}>
                <CircularProgress size={24} sx={{ color: 'primary.main' }} />
              </Box>
            ) : trendsError ? (
              <ErrorState
                error={trendError}
                title="Attendance trend unavailable"
                message="The 7-day trend could not be loaded. Retry to view historical attendance."
                retry={() => { void refetchTrends(); }}
                retryLabel="Retry attendance trend"
              />
            ) : trendData && trendData.some((d) => d.present > 0 || d.absent > 0) ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="displayDate"
                    tick={{ fontSize: 12 ,  color: 'text.secondary' }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: "var(--mui-palette-text-secondary)" }}
                    tickFormatter={(value) => `${value}%`}
                  />
                  <Tooltip
                    formatter={(value) => [
                      `${Array.isArray(value) ? value.join(", ") : value}%`,
                      "Attendance Rate",
                    ]}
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
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                <TrendingUpIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
                <p>No attendance data available for the past 7 days</p>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
