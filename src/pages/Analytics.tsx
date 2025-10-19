import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnalyticsOverview } from "@/components/analytics/AnalyticsOverview";
import { StudentAnalytics } from "@/components/analytics/StudentAnalytics";
import { AcademicAnalytics } from "@/components/analytics/AcademicAnalytics";
import { FinancialAnalytics } from "@/components/analytics/FinancialAnalytics";
import { AttendanceAnalytics } from "@/components/analytics/AttendanceAnalytics";
import { AttendanceAlertsCard } from "@/components/analytics/AttendanceAlertsCard";
import { PerformanceTrendsCard } from "@/components/analytics/PerformanceTrendsCard";
import { FeeCollectionCard } from "@/components/analytics/FeeCollectionCard";
import { BarChart3, TrendingUp, Users, BookOpen, CreditCard, Calendar } from "lucide-react";

const Analytics = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6 sm:space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Analytics & Reports</h1>
          <p className="text-lg sm:text-base text-muted-foreground mt-2 sm:mt-1">
            Comprehensive insights into your school's performance and operations
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid gap-5 sm:gap-4 grid-cols-2 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-3 sm:pb-3">
              <div className="flex items-center gap-3 sm:gap-2">
                <Users className="h-7 w-7 sm:h-4 sm:w-4 text-primary" />
                <p className="text-sm sm:text-sm text-muted-foreground">Students</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold">Analytics</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-3">
              <div className="flex items-center gap-3 sm:gap-2">
                <BookOpen className="h-7 w-7 sm:h-4 sm:w-4 text-success" />
                <p className="text-sm sm:text-sm text-muted-foreground">Academic</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold">Performance</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-3">
              <div className="flex items-center gap-3 sm:gap-2">
                <CreditCard className="h-7 w-7 sm:h-4 sm:w-4 text-warning" />
                <p className="text-sm sm:text-sm text-muted-foreground">Financial</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold">Reports</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-3">
              <div className="flex items-center gap-3 sm:gap-2">
                <Calendar className="h-7 w-7 sm:h-4 sm:w-4 text-blue-500" />
                <p className="text-sm sm:text-sm text-muted-foreground">Attendance</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold">Tracking</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-6 sm:space-y-6">
          <TabsList className="w-full sm:w-auto overflow-x-auto">
            <TabsTrigger value="overview" className="text-base sm:text-sm touch-manipulation">Overview</TabsTrigger>
            <TabsTrigger value="students" className="text-base sm:text-sm touch-manipulation">Students</TabsTrigger>
            <TabsTrigger value="academic" className="text-base sm:text-sm touch-manipulation">Academic</TabsTrigger>
            <TabsTrigger value="financial" className="text-base sm:text-sm touch-manipulation">Financial</TabsTrigger>
            <TabsTrigger value="attendance" className="text-base sm:text-sm touch-manipulation">Attendance</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-5 sm:space-y-4">
            <AnalyticsOverview />
            <div className="grid gap-5 sm:gap-4 grid-cols-1 md:grid-cols-2">
              <AttendanceAlertsCard />
              <FeeCollectionCard />
            </div>
          </TabsContent>

          <TabsContent value="students">
            <StudentAnalytics />
          </TabsContent>

          <TabsContent value="academic" className="space-y-5 sm:space-y-4">
            <AcademicAnalytics />
            <PerformanceTrendsCard />
          </TabsContent>

          <TabsContent value="financial">
            <FinancialAnalytics />
          </TabsContent>

          <TabsContent value="attendance">
            <AttendanceAnalytics />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Analytics;
