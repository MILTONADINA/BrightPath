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
import Box from "@mui/material/Box";

export default function AnalyticsDashboard() {
  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Analytics Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Comprehensive insights into school performance and metrics
          </Box>
        </div>
      </Box>

      <AnalyticsStats />

      <Tabs defaultValue="performance" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="performance" sx={{ gap: 1 }}>
            <BarChartIcon sx={{ height: 16, width: 16 }} />
            Performance
          </TabsTrigger>
          <TabsTrigger value="attendance" sx={{ gap: 1 }}>
            <PeopleIcon sx={{ height: 16, width: 16 }} />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="financial" sx={{ gap: 1 }}>
            <TrendingUpIcon sx={{ height: 16, width: 16 }} />
            Financial
          </TabsTrigger>
          <TabsTrigger value="enrollment" sx={{ gap: 1 }}>
            <SchoolIcon sx={{ height: 16, width: 16 }} />
            Enrollment
          </TabsTrigger>
        </TabsList>

        <TabsContent value="performance" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Student Performance Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <StudentPerformanceChart />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Attendance Analytics</CardTitle>
            </CardHeader>
            <CardContent>
              <AttendanceChart />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financial" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Financial Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <FinancialChart />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enrollment" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
    </Box>
  );
}
