import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendChart } from "@/components/analytics/TrendChart";
import { GradeDistributionChart } from "@/components/analytics/GradeDistributionChart";
import { Progress } from "@/components/ui/progress";
import { BarChart3, TrendingUp, Users, Award } from "lucide-react";

interface GradeAnalyticsProps {
  courseId?: string;
  classId?: string;
  termId?: string;
}

export function GradeAnalytics({ courseId, classId, termId }: GradeAnalyticsProps) {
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
        <CardTitle className="flex items-center gap-3 sm:gap-2.5 md:gap-2 text-2xl sm:text-xl md:text-lg">
          <BarChart3 className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5" />
          Grade Analytics
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="distribution">Distribution</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 sm:space-y-5 md:space-y-4">
            <div className="grid gap-6 sm:gap-5 md:gap-4 md:grid-cols-2">
              <div className="space-y-3 sm:space-y-2.5 md:space-y-2">
                <p className="text-base sm:text-sm text-muted-foreground">Class Average</p>
                <p className="text-4xl sm:text-3xl md:text-2xl lg:text-xl font-bold">{analytics.classAverage}%</p>
                <Progress value={analytics.classAverage} className="h-3 sm:h-2.5 md:h-2" />
              </div>
              <div className="space-y-3 sm:space-y-2.5 md:space-y-2">
                <p className="text-base sm:text-sm text-muted-foreground">Pass Rate</p>
                <p className="text-4xl sm:text-3xl md:text-2xl lg:text-xl font-bold">{analytics.passRate}%</p>
                <Progress value={analytics.passRate} className="h-3 sm:h-2.5 md:h-2" />
              </div>
            </div>

            <div className="grid gap-5 sm:gap-4 md:grid-cols-3">
              <div className="p-6 sm:p-5 md:p-4 border rounded-lg">
                <div className="flex items-center gap-3 sm:gap-2.5 md:gap-2 mb-3 sm:mb-2.5 md:mb-2">
                  <Award className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-yellow-500 shrink-0" />
                  <p className="text-base sm:text-sm text-muted-foreground">Highest</p>
                </div>
                <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{analytics.highest}%</p>
              </div>
              <div className="p-6 sm:p-5 md:p-4 border rounded-lg">
                <div className="flex items-center gap-3 sm:gap-2.5 md:gap-2 mb-3 sm:mb-2.5 md:mb-2">
                  <Users className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-blue-500 shrink-0" />
                  <p className="text-base sm:text-sm text-muted-foreground">Median</p>
                </div>
                <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{analytics.median}%</p>
              </div>
              <div className="p-6 sm:p-5 md:p-4 border rounded-lg">
                <div className="flex items-center gap-3 sm:gap-2.5 md:gap-2 mb-3 sm:mb-2.5 md:mb-2">
                  <TrendingUp className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-red-500 shrink-0" />
                  <p className="text-base sm:text-sm text-muted-foreground">Lowest</p>
                </div>
                <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{analytics.lowest}%</p>
              </div>
            </div>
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