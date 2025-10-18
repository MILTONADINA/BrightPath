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
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold">Analytics & Reports</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Comprehensive insights into your school's performance and operations
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 sm:h-4 sm:w-4 text-primary" />
                <p className="text-xs sm:text-sm text-muted-foreground">Students</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">Analytics</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 sm:h-4 sm:w-4 text-success" />
                <p className="text-xs sm:text-sm text-muted-foreground">Academic</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">Performance</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 sm:h-4 sm:w-4 text-warning" />
                <p className="text-xs sm:text-sm text-muted-foreground">Financial</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">Reports</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 sm:h-4 sm:w-4 text-blue-500" />
                <p className="text-xs sm:text-sm text-muted-foreground">Attendance</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">Tracking</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-4 sm:space-y-6">
          <TabsList className="w-full sm:w-auto overflow-x-auto">
            <TabsTrigger value="overview" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation">Overview</TabsTrigger>
            <TabsTrigger value="students" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation">Students</TabsTrigger>
            <TabsTrigger value="academic" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation">Academic</TabsTrigger>
            <TabsTrigger value="financial" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation">Financial</TabsTrigger>
            <TabsTrigger value="attendance" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation">Attendance</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-3 sm:space-y-4">
            <AnalyticsOverview />
            <div className="grid gap-3 sm:gap-4 grid-cols-1 md:grid-cols-2">
              <AttendanceAlertsCard />
              <FeeCollectionCard />
            </div>
          </TabsContent>

          <TabsContent value="students">
            <StudentAnalytics />
          </TabsContent>

          <TabsContent value="academic" className="space-y-3 sm:space-y-4">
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
