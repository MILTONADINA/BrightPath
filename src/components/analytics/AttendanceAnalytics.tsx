import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAttendanceAnalytics, useAttendanceChartData } from "@/hooks/useAnalytics";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Calendar, TrendingUp, UserCheck, UserX, Clock } from "lucide-react";

export function AttendanceAnalytics() {
  const { data: analytics, isLoading } = useAttendanceAnalytics();
  const { data: attendanceChartData } = useAttendanceChartData();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="h-4 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-muted animate-pulse rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <div className="h-6 bg-muted animate-pulse rounded"></div>
          </CardHeader>
          <CardContent>
            <div className="h-64 bg-muted animate-pulse rounded"></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalRecords = analytics?.totalRecords || 0;
  const presentCount = analytics?.statusDistribution?.present || 0;
  const absentCount = analytics?.statusDistribution?.absent || 0;
  const lateCount = analytics?.statusDistribution?.late || 0;
  const attendanceRate = totalRecords > 0 ? (presentCount / totalRecords) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Total Records</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalRecords}</p>
            <p className="text-xs text-muted-foreground">
              All attendance records
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Present</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">{presentCount}</p>
            <p className="text-xs text-muted-foreground">
              {totalRecords > 0 ? Math.round((presentCount / totalRecords) * 100) : 0}% of total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <UserX className="h-4 w-4 text-destructive" />
              <p className="text-sm text-muted-foreground">Absent</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">{absentCount}</p>
            <p className="text-xs text-muted-foreground">
              {totalRecords > 0 ? Math.round((absentCount / totalRecords) * 100) : 0}% of total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Attendance Rate</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">{attendanceRate.toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">
              Overall attendance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Attendance Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Attendance Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={(attendanceChartData?.labels || []).map((month, index) => ({
              month,
              present: attendanceChartData?.datasets?.[0]?.data?.[index] || 0,
              absent: attendanceChartData?.datasets?.[1]?.data?.[index] || 0
            }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="present" stackId="a" fill="#10B981" name="Present" />
              <Bar dataKey="absent" stackId="a" fill="#EF4444" name="Absent" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Attendance Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analytics?.attendancePercentages?.map((status, index) => (
              <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  {status.status === "present" && <UserCheck className="h-5 w-5 text-success" />}
                  {status.status === "absent" && <UserX className="h-5 w-5 text-destructive" />}
                  {status.status === "late" && <Clock className="h-5 w-5 text-warning" />}
                  <div>
                    <p className="font-medium capitalize">{status.status}</p>
                    <p className="text-sm text-muted-foreground">
                      {status.count} records
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold">{status.percentage.toFixed(1)}%</p>
                  <p className="text-xs text-muted-foreground">
                    of total records
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Attendance Insights */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Performing Classes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm">Form 4 Science</span>
                <span className="text-sm font-medium text-success">95.2%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Form 3 East</span>
                <span className="text-sm font-medium text-success">92.8%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Form 2 West</span>
                <span className="text-sm font-medium text-success">89.5%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Form 1 East</span>
                <span className="text-sm font-medium text-success">87.3%</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Areas for Improvement</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm">Form 1 West</span>
                <span className="text-sm font-medium text-warning">78.2%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Form 2 East</span>
                <span className="text-sm font-medium text-warning">81.5%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Form 3 West</span>
                <span className="text-sm font-medium text-warning">83.7%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Form 4 Arts</span>
                <span className="text-sm font-medium text-warning">85.1%</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Trends */}
      <Card>
        <CardHeader>
          <CardTitle>Weekly Attendance Pattern</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-7">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => (
              <div key={day} className="text-center">
                <p className="text-sm font-medium">{day}</p>
                <p className="text-2xl font-bold">
                  {[92, 88, 90, 85, 87, 45, 20][index]}%
                </p>
                <p className="text-xs text-muted-foreground">
                  {day === 'Sat' || day === 'Sun' ? 'Weekend' : 'Weekday'}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
