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
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average GPA</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">3.45</div>
            <p className="text-xs text-muted-foreground">
              +0.12 from last term
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">87.5%</div>
            <p className="text-xs text-muted-foreground">
              +2.3% from last term
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Top Performers</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">45</div>
            <p className="text-xs text-muted-foreground">
              Students with 3.8+ GPA
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">At Risk</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">
              Students below 2.0 GPA
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 md:grid-cols-2">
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
      <div className="grid gap-6 md:grid-cols-2">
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