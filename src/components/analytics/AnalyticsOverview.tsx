import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAnalyticsOverview } from "@/hooks/useAnalytics";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";
import { TrendingUp, Users, BookOpen, CreditCard, Calendar } from "lucide-react";

export function AnalyticsOverview() {
  const analytics = useAnalyticsOverview();

  if (analytics.isLoading) {
    return (
      <div className="grid gap-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
        <div className="grid gap-6 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <div className="h-6 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-64 bg-muted animate-pulse rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Prepare data for charts
  const studentData = analytics?.studentData?.classDistribution ? 
    Object.entries(analytics.studentData.classDistribution).map(([name, value]) => ({ name, students: value })) : [];

  const gradeData = analytics?.academicData?.gradeDistribution ?
    Object.entries(analytics.academicData.gradeDistribution).map(([grade, count]) => ({ grade, count })) : [];

  const revenueData = analytics?.financialData?.monthlyRevenue ?
    Object.entries(analytics.financialData.monthlyRevenue)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, revenue]) => ({ month, revenue })) : [];

  const attendanceData = analytics?.attendanceData?.monthlyTrend ?
    Object.entries(analytics.attendanceData.monthlyTrend)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({ 
        month, 
        present: (data as any)?.present || 0, 
        absent: (data as any)?.absent || 0
      })) : [];

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Total Students</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.studentData?.totalStudents || 0}</p>
            <p className="text-xs text-muted-foreground">
              {analytics?.studentData?.activeStudents || 0} active
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Assessments</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.academicData?.totalAssessments || 0}</p>
            <p className="text-xs text-muted-foreground">
              Academic records
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Revenue</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              KES {(analytics?.financialData?.totalRevenue || 0).toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground">
              Total collected
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-500" />
              <p className="text-sm text-muted-foreground">Attendance</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.attendanceData?.totalRecords || 0}</p>
            <p className="text-xs text-muted-foreground">
              Records tracked
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Student Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Student Distribution by Class</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={studentData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="students" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Grade Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Grade Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={gradeData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ grade, count }) => `${grade}: ${count}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {gradeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Revenue Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(value) => [`KES ${value.toLocaleString()}`, 'Revenue']} />
                <Line type="monotone" dataKey="revenue" stroke="#10B981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Attendance Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Attendance Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={attendanceData}>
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
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-success" />
              Academic Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {analytics?.academicData?.subjectPerformance?.slice(0, 3).map((subject, index) => (
                <div key={index} className="flex justify-between">
                  <span className="text-sm">{subject.subject}</span>
                  <span className="text-sm font-medium">{subject.average.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-warning" />
              Financial Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm">Total Revenue</span>
                <span className="text-sm font-medium">
                  KES {(analytics?.financialData?.totalRevenue || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Pending Fees</span>
                <span className="text-sm font-medium">
                  KES {(analytics?.financialData?.pendingFees || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Collection Rate</span>
                <span className="text-sm font-medium">
                  {analytics?.financialData?.totalRevenue && analytics?.financialData?.pendingFees ? 
                    `${((analytics.financialData.totalRevenue / (analytics.financialData.totalRevenue + analytics.financialData.pendingFees)) * 100).toFixed(1)}%` : 
                    '0%'
                  }
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-500" />
              Attendance Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {analytics?.attendanceData?.attendancePercentages?.map((status, index) => (
                <div key={index} className="flex justify-between">
                  <span className="text-sm capitalize">{status.status}</span>
                  <span className="text-sm font-medium">{status.percentage.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
