import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import BarChartIcon from "@mui/icons-material/BarChart";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendChart } from "@/components/analytics/TrendChart";
import { GradeDistributionChart } from "@/components/analytics/GradeDistributionChart";
import { Progress } from "@/components/ui/progress";

interface GradeAnalyticsProps {
  courseId?: string;
  classId?: string;
  termId?: string;
}

export function GradeAnalytics({ courseId: _courseId, classId: _classId, termId: _termId }: GradeAnalyticsProps) {
  // Mock data - in real app, fetch from API
  const analytics = {
    classAverage: 78.5,
    highest: 95,
    lowest: 45,
    median: 80,
    passRate: 87.5,
    trends: [
      { date: "Week 1", value: 75 },
      { date: "Week 2", value: 77 },
      { date: "Week 3", value: 76 },
      { date: "Week 4", value: 78.5 },
    ],
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { lg: 0.75 }, fontSize: { lg: '1rem' } }}>
          <BarChartIcon sx={{ height: { lg: 16 }, width: { lg: 16 } }} />
          Grade Analytics
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overview" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
          <TabsList sx={{ height: 'auto', py: 1 }}>
            <TabsTrigger value="overview" sx={{ fontSize: { md: '0.75rem' } }}>Overview</TabsTrigger>
            <TabsTrigger value="distribution" sx={{ fontSize: { md: '0.75rem' } }}>Distribution</TabsTrigger>
            <TabsTrigger value="trends" sx={{ fontSize: { md: '0.75rem' } }}>Trends</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" sx={{ display: { lg: 'flex' }, flexDirection: { lg: 'column' }, gap: { lg: 1.5 } }}>
            <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5, md: 2, lg: 1.5 }, gridTemplateColumns: { md: '1fr 1fr' } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 } }}>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' } ,  color: 'text.secondary' }}>Class Average</Box>
                <Box component="p" sx={{ fontSize: { xs: '2.25rem', sm: '1.875rem', md: '1.5rem', lg: '1.25rem' }, fontWeight: 700 }}>{analytics.classAverage}%</Box>
                <Progress value={analytics.classAverage} sx={{ height: { sm: 10, md: 8, lg: 6 } }} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 } }}>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' } ,  color: 'text.secondary' }}>Pass Rate</Box>
                <Box component="p" sx={{ fontSize: { xs: '2.25rem', sm: '1.875rem', md: '1.5rem', lg: '1.25rem' }, fontWeight: 700 }}>{analytics.passRate}%</Box>
                <Progress value={analytics.passRate} sx={{ height: { sm: 10, md: 8, lg: 6 } }} />
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gap: { xs: 2.5, sm: 2, md: 1.5 }, gridTemplateColumns: { md: '1fr 1fr 1fr' } }}>
              <Box sx={{ p: { xs: 3, sm: 2.5, md: 2, lg: 1.5 }, borderRadius: 2 ,  border: 1, borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 }, mb: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 } }}>
                  <EmojiEventsIcon sx={{ height: { lg: 12 }, width: { lg: 12 }, color: 'warning.main', flexShrink: 0 }} />
                  <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' } ,  color: 'text.secondary' }}>Highest</Box>
                </Box>
                <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700 }}>{analytics.highest}%</Box>
              </Box>
              <Box sx={{ p: { xs: 3, sm: 2.5, md: 2, lg: 1.5 }, borderRadius: 2 ,  border: 1, borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 }, mb: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 } }}>
                  <PeopleIcon sx={{ height: { lg: 12 }, width: { lg: 12 }, color: 'primary.main', flexShrink: 0 }} />
                  <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' } ,  color: 'text.secondary' }}>Median</Box>
                </Box>
                <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700 }}>{analytics.median}%</Box>
              </Box>
              <Box sx={{ p: { xs: 3, sm: 2.5, md: 2, lg: 1.5 }, borderRadius: 2 ,  border: 1, borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 }, mb: { xs: 1.5, sm: 1.25, md: 1, lg: 0.75 } }}>
                  <TrendingUpIcon sx={{ height: { lg: 12 }, width: { lg: 12 }, color: 'error.main', flexShrink: 0 }} />
                  <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' } ,  color: 'text.secondary' }}>Lowest</Box>
                </Box>
                <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700 }}>{analytics.lowest}%</Box>
              </Box>
            </Box>
          </TabsContent>

          <TabsContent value="distribution">
            <GradeDistributionChart />
          </TabsContent>

          <TabsContent value="trends">
            <TrendChart
              title="Performance Trend"
              data={analytics.trends}
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
