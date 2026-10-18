import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import RemoveIcon from "@mui/icons-material/Remove";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ErrorIcon from "@mui/icons-material/Error";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useStudentStats } from "@/hooks/useStudentStats";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";

interface StudentStatsCardProps {
  studentId: string;
  classId?: string;
  termId?: string;
  showComparison?: boolean;
}

export function StudentStatsCard({ 
  studentId, 
  classId, 
  termId,
  showComparison = true 
}: StudentStatsCardProps) {
  const { data: stats, isLoading, error } = useStudentStats(studentId, classId, termId);

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
          <LoadingSpinner />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>Failed to load student statistics</AlertDescription>
      </Alert>
    );
  }

  if (!stats || stats.totalAssessments === 0) {
    return (
      <Alert>
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>No assessment data available yet</AlertDescription>
      </Alert>
    );
  }

  const getTrendIcon = () => {
    if (stats.trend === "improving") return <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    if (stats.trend === "declining") return <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    return <RemoveIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
  };

  const getTrendColor = () => {
    if (stats.trend === "improving") return "success.main";
    if (stats.trend === "declining") return "error.main";
    return "text.secondary";
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Overview Stats */}
      <Box sx={{ display: 'grid', gap: { sm: 2 }, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Average Score</CardTitle>
            <GpsFixedIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', flexShrink: 0 }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { lg: '1.125rem' }, fontWeight: 700 }}>{stats.averagePercentage.toFixed(1)}%</Box>
            <Progress value={stats.averagePercentage} sx={{ mt: { sm: 1 }, height: { sm: 10, md: 8 } }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Pass Rate</CardTitle>
            <EmojiEventsIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', flexShrink: 0 }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { lg: '1.125rem' }, fontWeight: 700 }}>{stats.passRate.toFixed(1)}%</Box>
            <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
              {Math.round((stats.passRate / 100) * stats.totalAssessments)}/{stats.totalAssessments} passed
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Performance Trend</CardTitle>
            {getTrendIcon()}
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700, textTransform: 'capitalize', color: getTrendColor() }}>
              {stats.trend}
            </Box>
            <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
              {stats.trendPercentage > 0 && `${stats.trendPercentage.toFixed(1)}% change`}
            </Box>
          </CardContent>
        </Card>

        {showComparison && stats.classComparison && (
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
              <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Class Position</CardTitle>
              <EmojiEventsIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', flexShrink: 0 }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: { lg: '1.125rem' }, fontWeight: 700 }}>
                {stats.classComparison.position}/{stats.classComparison.totalStudents}
              </Box>
              <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
                Class avg: {stats.classComparison.classAverage.toFixed(1)}%
              </Box>
            </CardContent>
          </Card>
        )}
      </Box>

      {/* Subject Performance */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { md: 1 }, fontSize: { md: '1.125rem' } }}>
            <MenuBookIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Subject Performance
          </CardTitle>
          <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>Average scores across different subjects</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
            {stats.subjectStats.map((subject) => (
              <Box key={subject.code} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, flexWrap: 'wrap' }}>
                    <Box component="span" sx={{ fontWeight: 500, fontSize: { sm: '1rem' } }}>{subject.name}</Box>
                    <Badge variant="outline" sx={{ fontSize: { sm: '0.75rem' } }}>{subject.code}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, flexShrink: 0 }}>
                    <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                      {subject.average.toFixed(1)}%
                    </Box>
                    <Badge sx={{ fontSize: { sm: '0.75rem' } }}>{subject.grade}</Badge>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 } }}>
                  <Progress value={subject.average} sx={{ flex: 1, height: { sm: 10, md: 8 } }} />
                  <Box component="span" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary', minWidth: { sm: '80px' }, textAlign: 'right' }}>
                    {subject.count} assessment{subject.count !== 1 ? "s" : ""}
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* Recent Assessments */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Recent Assessments</CardTitle>
          <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>Latest assessment results</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            {stats.recentAssessments.map((assessment) => (
              <Box
                key={assessment.id}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: { md: 1.5 }, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, mb: { md: 0.5 }, flexWrap: 'wrap' }}>
                    <Box component="p" sx={{ fontWeight: 500, fontSize: { sm: '0.875rem' } }}>{assessment.name}</Box>
                    <Badge variant="outline" sx={{ fontSize: { sm: '0.75rem' } }}>
                      {assessment.courseName}
                    </Badge>
                  </Box>
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                    {formatDbDate(assessment.date, "P")}
                  </Box>
                </Box>
                <Box sx={{ textAlign: 'right', ml: 2, flexShrink: 0 }}>
                  <Box sx={{ fontWeight: 700, fontSize: { md: '1rem' } }}>{assessment.grade}</Box>
                  <Box sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                    {assessment.score}/{assessment.totalMarks}
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
