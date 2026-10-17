import Box from "@mui/material/Box";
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
  useCoursePerformance,
} from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function AcademicAnalytics() {
  const { data: analyticsData, isLoading, error } = useAdvancedAnalytics();
  const {
    data: studentsAtRisk,
    isError: studentsAtRiskFailed,
    refetch: refetchStudentsAtRisk,
  } = useStudentsAtRisk();
  // With no selected academic-year filter, the endpoint derives the caller's
  // organization from the JWT and compares every active class in that scope.
  // A school/organization id must never be sent as academicYearId.
  const {
    data: classPerformance,
    isError: classPerformanceFailed,
    refetch: refetchClassPerformance,
  } = useClassPerformanceComparison();
  const {
    data: coursePerformance,
    isLoading: coursePerfLoading,
    isError: coursePerformanceFailed,
    refetch: refetchCoursePerformance,
  } = useCoursePerformance();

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

  const topPerformers = analyticsData?.overview?.topPerformers ?? 0;
  const atRiskCount = studentsAtRiskFailed
    ? "—"
    : Array.isArray(studentsAtRisk)
      ? studentsAtRisk.length
      : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Overview Stats */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>
              Average GPA
            </CardTitle>
            <MenuBookIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>
              {analyticsData?.overview?.averageGPA.toFixed(2) || "N/A"}
            </Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              {analyticsData?.scope?.level === "organization"
                ? "School-wide average"
                : analyticsData?.scope?.level === "tenant"
                  ? "Tenant-wide average"
                  : "Scoped average"}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>
              Pass Rate
            </CardTitle>
            <TrendingUpIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>
              {analyticsData?.overview?.passRate?.toFixed(1) || "N/A"}%
            </Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              Across all subjects
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>
              Top Performers
            </CardTitle>
            <EmojiEventsIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>
              {topPerformers}
            </Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              Students averaging 80% or above
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>
              At Risk
            </CardTitle>
            <PeopleIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>
              {atRiskCount}
            </Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              Students with low grades
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Charts */}
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5 }, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
        <GradeDistributionChart />
        {classPerformanceFailed ? (
          <Alert variant="destructive">
            <AlertDescription>
              Class performance is unavailable.{" "}
              <Button variant="outline" size="sm" onClick={() => void refetchClassPerformance()} sx={{ ml: 1 }}>
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <TrendChart
            title="Class Performance Trend"
            data={classPerformance?.map((c) => ({
              name: c.className,
              value: c.averagePerformance,
            })) || []}
          />
        )}
      </Box>

      {/* Detailed Analytics */}
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5 }, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
        <StudentRankingCard rankings={analyticsData?.studentRankings || []} />
        <CoursePerformanceCard
          courses={coursePerformance ?? []}
          isLoading={coursePerfLoading}
          isError={coursePerformanceFailed}
          retry={() => void refetchCoursePerformance()}
        />
      </Box>
      {studentsAtRiskFailed && (
        <Alert variant="destructive">
          <AlertDescription>
            At-risk students could not be measured.{" "}
            <Button variant="outline" size="sm" onClick={() => void refetchStudentsAtRisk()} sx={{ ml: 1 }}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </Box>
  );
}
