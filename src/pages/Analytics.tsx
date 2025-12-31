import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnalyticsOverview } from "@/components/analytics/AnalyticsOverview";
import { StudentAnalytics } from "@/components/analytics/StudentAnalytics";
import { AcademicAnalytics } from "@/components/analytics/AcademicAnalytics";
import { FinancialAnalytics } from "@/components/analytics/FinancialAnalytics";
import { AttendanceAnalytics } from "@/components/analytics/AttendanceAnalytics";
import { AttendanceAlertsCard } from "@/components/analytics/AttendanceAlertsCard";
import { PerformanceTrendsCard } from "@/components/analytics/PerformanceTrendsCard";
import { FeeCollectionCard } from "@/components/analytics/FeeCollectionCard";
import { FeatureGate } from "@/components/ui/FeatureGate";

const Analytics = () => {
  return (
    <div className="space-y-6 sm:space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Analytics & Reports</h1>
          <p className="text-lg sm:text-base text-muted-foreground mt-2 sm:mt-1">
            Comprehensive insights into your school's performance and operations
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-2 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-4 sm:pb-3 p-6 sm:p-5 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <PeopleIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-primary" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Students</p>
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-0 sm:p-5 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold">Analytics</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-4 sm:pb-3 p-6 sm:p-5 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <MenuBookIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-success" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Academic</p>
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-0 sm:p-5 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold">Performance</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-4 sm:pb-3 p-6 sm:p-5 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <CreditCardIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-warning" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Financial</p>
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-0 sm:p-5 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold">Reports</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-4 sm:pb-3 p-6 sm:p-5 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <CalendarTodayIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-blue-500" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Attendance</p>
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-0 sm:p-5 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold">Tracking</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-6 sm:space-y-5 md:space-y-6">
          <TabsList className="w-full sm:w-auto overflow-x-auto flex-wrap gap-2 sm:gap-1 p-2 sm:p-1.5 md:p-1 h-auto md:h-10">
            <TabsTrigger value="overview" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Overview</TabsTrigger>
            <TabsTrigger value="students" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Students</TabsTrigger>
            <TabsTrigger value="academic" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Academic</TabsTrigger>
            <TabsTrigger value="financial" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Financial</TabsTrigger>
            <TabsTrigger value="attendance" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Attendance</TabsTrigger>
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
            <FeatureGate featureKey="custom_reports">
              <PerformanceTrendsCard />
            </FeatureGate>
          </TabsContent>

          <TabsContent value="financial">
            <FinancialAnalytics />
          </TabsContent>

          <TabsContent value="attendance">
            <AttendanceAnalytics />
          </TabsContent>
        </Tabs>
    </div>
  );
};

export default Analytics;
