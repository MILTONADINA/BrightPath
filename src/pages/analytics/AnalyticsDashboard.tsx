import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import BarChartIcon from "@mui/icons-material/BarChart";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StudentPerformanceChart from "@/components/analytics/StudentPerformanceChart";
import AttendanceChart from "@/components/analytics/AttendanceChart";
import FinancialChart from "@/components/analytics/FinancialChart";
import EnrollmentChart from "@/components/analytics/EnrollmentChart";
import AnalyticsStats from "@/components/analytics/AnalyticsStats";

export default function AnalyticsDashboard() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
          <p className="text-muted-foreground">
            Comprehensive insights into school performance and metrics
          </p>
        </div>
      </div>

      <AnalyticsStats />

      <Tabs defaultValue="performance" className="space-y-4">
        <TabsList>
          <TabsTrigger value="performance" className="gap-2">
            <BarChartIcon className="h-4 w-4" />
            Performance
          </TabsTrigger>
          <TabsTrigger value="attendance" className="gap-2">
            <PeopleIcon className="h-4 w-4" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="financial" className="gap-2">
            <TrendingUpIcon className="h-4 w-4" />
            Financial
          </TabsTrigger>
          <TabsTrigger value="enrollment" className="gap-2">
            <SchoolIcon className="h-4 w-4" />
            Enrollment
          </TabsTrigger>
        </TabsList>

        <TabsContent value="performance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Student Performance Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <StudentPerformanceChart />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Attendance Analytics</CardTitle>
            </CardHeader>
            <CardContent>
              <AttendanceChart />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financial" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Financial Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <FinancialChart />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enrollment" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Enrollment Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <EnrollmentChart />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
