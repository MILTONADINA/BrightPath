import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useStudentAnalytics, useStudentChartData } from "@/hooks/useAnalytics";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Users, TrendingUp, UserCheck, UserX } from "lucide-react";

export function StudentAnalytics() {
  const { data: analytics, isLoading } = useStudentAnalytics();
  const { data: chartData } = useStudentChartData();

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

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Total Students</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.totalStudents || 0}</p>
            <p className="text-xs text-muted-foreground">
              All enrolled students
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Active Students</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">{analytics?.activeStudents || 0}</p>
            <p className="text-xs text-muted-foreground">
              Currently enrolled
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <UserX className="h-4 w-4 text-destructive" />
              <p className="text-sm text-muted-foreground">Suspended</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">{analytics?.suspendedStudents || 0}</p>
            <p className="text-xs text-muted-foreground">
              Temporarily suspended
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Growth Rate</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">+12%</p>
            <p className="text-xs text-muted-foreground">
              This academic year
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Student Distribution Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Student Distribution by Class</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={(chartData?.labels || []).map((label, index) => ({
              class: label,
              students: chartData?.datasets?.[0]?.data?.[index] || 0
            }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="class" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="students" fill="#3B82F6" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Class Distribution Table */}
      <Card>
        <CardHeader>
          <CardTitle>Class Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Object.entries(analytics?.classDistribution || {}).map(([className, count]) => (
              <div key={className} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="font-medium">{className}</p>
                  <p className="text-sm text-muted-foreground">
                    {count} students
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold">{count}</p>
                  <p className="text-xs text-muted-foreground">
                    {analytics?.totalStudents ? Math.round((count / analytics.totalStudents) * 100) : 0}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
