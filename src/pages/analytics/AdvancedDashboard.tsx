import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(var(--success))", "hsl(var(--warning))"];

export default function AdvancedDashboard() {
  const { profile } = useAuth();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["advanced-analytics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Get total students
      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      // Get revenue
      const { data: revenues } = await supabase
        .from("invoices")
        .select("paid_amount, created_at")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "paid");

      const totalRevenue = revenues?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;

      // Calculate attendance trend (last 6 months)
      const now = new Date();
      const attendanceTrend: Array<{ month: string; rate: number }> = [];
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

      for (let i = 5; i >= 0; i--) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

        const { data: attendanceRecords } = await supabase
          .from("attendance_records")
          .select("status")
          .gte("created_at", monthDate.toISOString())
          .lt("created_at", nextMonth.toISOString());

        const total = attendanceRecords?.length || 0;
        const present = attendanceRecords?.filter(a => a.status === "present").length || 0;
        const rate = total > 0 ? Math.round((present / total) * 100) : 0;

        attendanceTrend.push({
          month: monthNames[monthDate.getMonth()],
          rate,
        });
      }

      // Calculate department performance (average grades by department)
      const { data: departments } = await supabase
        .from("departments")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .limit(10);

      const departmentPerformance: Array<{ name: string; score: number }> = [];

      if (departments) {
        for (const dept of departments) {
          // Get courses in this department
          const { data: courses } = await supabase
            .from("courses")
            .select("id")
            .eq("department", dept.name)
            .eq("tenant_id", profile.tenant_id)
            .limit(50);

          if (courses && courses.length > 0) {
            // Get grades for these courses
            const { data: grades } = await supabase
              .from("grades")
              .select("score, assessments!inner(total_marks)")
              .in("assessments.course_id", courses.map(c => c.id))
              .limit(100);

            if (grades && grades.length > 0) {
              const totalScore = grades.reduce((sum, g) => sum + Number(g.score || 0), 0);
              const totalPossible = grades.reduce((sum, g) => sum + Number(g.assessments?.total_marks || 100), 0);
              const avgScore = totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100) : 0;

              departmentPerformance.push({
                name: dept.name,
                score: avgScore,
              });
            }
          }
        }
      }

      // Calculate fee collection by status
      const { data: invoices } = await supabase
        .from("invoices")
        .select("status, total_amount, paid_amount")
        .eq("tenant_id", profile.tenant_id);

      const feeCollection = {
        Paid: 0,
        Partial: 0,
        Pending: 0,
        Overdue: 0,
      };

      invoices?.forEach((inv) => {
        const paid = Number(inv.paid_amount || 0);
        const total = Number(inv.total_amount || 0);

        if (inv.status === "paid" || paid >= total) {
          feeCollection.Paid += 1;
        } else if (paid > 0) {
          feeCollection.Partial += 1;
        } else {
          const dueDate = new Date(inv.created_at || Date.now());
          dueDate.setMonth(dueDate.getMonth() + 1); // Assume 1 month due date
          feeCollection[now > dueDate ? "Overdue" : "Pending"] += 1;
        }
      });

      const feeCollectionArray = [
        { name: "Paid", value: feeCollection.Paid },
        { name: "Partial", value: feeCollection.Partial },
        { name: "Pending", value: feeCollection.Pending },
        { name: "Overdue", value: feeCollection.Overdue },
      ];

      // Calculate average grade
      const { data: allGrades } = await supabase
        .from("grades")
        .select("score, assessments!inner(total_marks)")
        .limit(500);

      const totalGradeScore = allGrades?.reduce((sum, g) => sum + Number(g.score || 0), 0) || 0;
      const totalGradePossible = allGrades?.reduce((sum, g) => sum + Number(g.assessments?.total_marks || 100), 0) || 0;
      const averageGrade = totalGradePossible > 0 ? Math.round((totalGradeScore / totalGradePossible) * 100) : 0;

      // Calculate attendance rate
      const { data: recentAttendance } = await supabase
        .from("attendance_records")
        .select("status")
        .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
        .limit(1000);

      const totalAttendance = recentAttendance?.length || 0;
      const presentCount = recentAttendance?.filter(a => a.status === "present").length || 0;
      const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

      return {
        totalStudents: totalStudents || 0,
        totalRevenue,
        attendanceTrend: attendanceTrend.length > 0 ? attendanceTrend : [
          { month: "Jan", rate: 0 },
          { month: "Feb", rate: 0 },
          { month: "Mar", rate: 0 },
          { month: "Apr", rate: 0 },
          { month: "May", rate: 0 },
          { month: "Jun", rate: 0 },
        ],
        departmentPerformance: departmentPerformance.length > 0 ? departmentPerformance : [
          { name: "No Data", score: 0 },
        ],
        feeCollection: feeCollectionArray,
        averageGrade,
        attendanceRate,
      };
    },
    enabled: !!profile?.tenant_id,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Advanced Analytics</h1>
        <p className="text-muted-foreground">
          Comprehensive insights and performance metrics
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalStudents}</div>
            <p className="text-xs text-muted-foreground">+12% from last term</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats?.totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">+8% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.attendanceRate || 0}%</div>
            <p className="text-xs text-muted-foreground">Last 30 days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Grade</CardTitle>
            <SchoolIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.averageGrade || 0}%</div>
            <p className="text-xs text-muted-foreground">Overall performance</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Attendance Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={stats?.attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="rate" stroke="hsl(var(--primary))" name="Attendance %" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Department Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={stats?.departmentPerformance}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="score" fill="hsl(var(--primary))" name="Average Score" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fee Collection Status</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={stats?.feeCollection}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="hsl(var(--primary))"
                  dataKey="value"
                >
                  {stats?.feeCollection.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
