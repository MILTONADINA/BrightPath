import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GradeDistributionChart } from "./GradeDistributionChart";
import { TrendChart } from "./TrendChart";
import { StudentRankingCard } from "./StudentRankingCard";
import { CoursePerformanceCard } from "./CoursePerformanceCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BookOpen, TrendingUp, Users, Award } from "lucide-react";

export function AcademicAnalytics() {
  const { data: analytics, isLoading, error } = useAdvancedAnalytics();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load academic analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-6">
      {/* Overview Stats */}
      <div className="grid gap-5 sm:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Average GPA</CardTitle>
            <BookOpen className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">3.45</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              +0.12 from last term
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Pass Rate</CardTitle>
            <TrendingUp className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">87.5%</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              +2.3% from last term
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Top Performers</CardTitle>
            <Award className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">45</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Students with 3.8+ GPA
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">At Risk</CardTitle>
            <Users className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">12</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Students below 2.0 GPA
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 sm:gap-5 grid-cols-1 md:grid-cols-2">
        <GradeDistributionChart />
        <TrendChart
          title="Academic Performance Trend"
          data={[
            { month: "Jan", value: 3.2 },
            { month: "Feb", value: 3.3 },
            { month: "Mar", value: 3.4 },
            { month: "Apr", value: 3.45 },
          ]}
        />
      </div>

      {/* Detailed Analytics */}
      <div className="grid gap-6 sm:gap-5 grid-cols-1 md:grid-cols-2">
        <StudentRankingCard 
          rankings={[
            { id: "1", name: "John Kamau", score: 95.5, rank: 1 },
            { id: "2", name: "Mary Wanjiku", score: 93.2, rank: 2 },
            { id: "3", name: "Peter Omondi", score: 91.8, rank: 3 },
          ]}
        />
        <CoursePerformanceCard />
      </div>
    </div>
  );
}