import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { GradeDistributionChart } from "./GradeDistributionChart";
import { TrendChart } from "./TrendChart";
import { StudentRankingCard } from "./StudentRankingCard";
import { CoursePerformanceCard } from "./CoursePerformanceCard";
import {
  useAdvancedAnalytics,
  useStudentsAtRisk,
  useClassPerformanceComparison,
} from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";

export function AcademicAnalytics() {
  const { profile } = useAuth();
  const { data: analyticsData, isLoading, error } = useAdvancedAnalytics();
  const { data: studentsAtRisk } = useStudentsAtRisk();
  const { data: classPerformance } = useClassPerformanceComparison(
    profile?.school_id || ""
  );

  if (isLoading) return <LoadingSpinner text="Analyzing academic data..." />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load academic analytics:{" "}
          {error instanceof Error ? error.message : String(error)}
        </AlertDescription>
      </Alert>
    );
  }

  const topPerformers = analyticsData?.overview?.topPerformers || 0;
  const atRiskCount = Array.isArray(studentsAtRisk) ? studentsAtRisk.length : 0;

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-6">
      {/* Overview Stats */}
      <div className="grid gap-5 sm:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">
              Average GPA
            </CardTitle>
            <MenuBookIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">
              {analyticsData?.overview?.averageGPA.toFixed(2) || "N/A"}
            </div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              School-wide average
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">
              Pass Rate
            </CardTitle>
            <TrendingUpIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">
              {analyticsData?.overview?.passRate?.toFixed(1) || "N/A"}%
            </div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Across all subjects
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">
              Top Performers
            </CardTitle>
            <EmojiEventsIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">
              {topPerformers}
            </div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Students with A- average
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">
              At Risk
            </CardTitle>
            <PeopleIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">
              {atRiskCount}
            </div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Students with low grades
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 sm:gap-5 grid-cols-1 md:grid-cols-2">
        <GradeDistributionChart />
        <TrendChart
          title="Class Performance Trend"
          data={
            classPerformance?.map((c) => ({
              name: c.className,
              value: c.averagePerformance,
            })) || []
          }
        />
      </div>

      {/* Detailed Analytics */}
      <div className="grid gap-6 sm:gap-5 grid-cols-1 md:grid-cols-2">
        <StudentRankingCard rankings={analyticsData?.studentRankings || []} />
        <CoursePerformanceCard />
      </div>
    </div>
  );
}
