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
import { Box } from "@mui/material";

const Analytics = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <div>
          <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Analytics & Reports</Box>
          <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 0.5 }}>
            Comprehensive insights into your school's performance and operations
          </Box>
        </div>

        {/* Quick Stats */}
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ pb: 1.5, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Students</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Analytics</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1.5, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <MenuBookIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Academic</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Performance</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1.5, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CreditCardIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Financial</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Reports</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1.5, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Tracking</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Tabs */}
        <Tabs defaultValue="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <TabsList sx={{ overflowX: 'auto', flexWrap: 'wrap', gap: 0.5, p: { md: 0.5 }, height: { md: 40 } }}>
            <TabsTrigger value="overview" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Overview</TabsTrigger>
            <TabsTrigger value="students" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Students</TabsTrigger>
            <TabsTrigger value="academic" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Academic</TabsTrigger>
            <TabsTrigger value="financial" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Financial</TabsTrigger>
            <TabsTrigger value="attendance" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Attendance</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <AnalyticsOverview />
            <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
              <AttendanceAlertsCard />
              <FeeCollectionCard />
            </Box>
          </TabsContent>

          <TabsContent value="students">
            <StudentAnalytics />
          </TabsContent>

          <TabsContent value="academic" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
    </Box>
  );
};

export default Analytics;
