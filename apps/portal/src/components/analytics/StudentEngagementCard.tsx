import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import RemoveIcon from "@mui/icons-material/Remove";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useStudentEngagement } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";

export function StudentEngagementCard() {
  const { data, isLoading, error, refetch } = useStudentEngagement();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Student engagement unavailable"
        retry={() => void refetch()}
      />
    );
  }
  if (!data) return null;

  const engagementMetrics = [
    { category: "Attendance", score: data.attendance.score, change: data.attendance.change, trend: data.attendance.trend, description: data.attendance.description },
    { category: "Submissions", score: data.submissions.score, change: data.submissions.change, trend: data.submissions.trend, description: data.submissions.description },
    { category: "Participation", score: data.participation.score, change: data.participation.change, trend: data.participation.trend, description: data.participation.description },
  ];

  const measuredScores = engagementMetrics.flatMap((metric) =>
    metric.score === null ? [] : [metric.score],
  );
  const overallEngagement = measuredScores.length
    ? Math.round(
        measuredScores.reduce((sum, score) => sum + score, 0) /
          measuredScores.length,
      )
    : null;

  const getTrendIcon = (trend: string | null) => {
    if (trend === null) return null;
    switch (trend) {
      case "up": return <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "down": return <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default: return <RemoveIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
    }
  };

  const getTrendBadge = (change: number | null, trend: string | null) => {
    if (change === null || trend === null) return null;
    if (trend === "stable") return <Badge variant="outline" sx={{ color: 'text.secondary' }}>No trend</Badge>;
    return <Badge variant={trend === "up" ? "default" : "destructive"}>{change > 0 ? "+" : ""}{change}%</Badge>;
  };

  const getScoreColor = (score: number | null) => {
    if (score === null) return 'text.secondary';
    if (score >= 90) return 'success.main';
    if (score >= 75) return 'primary.main';
    if (score >= 60) return 'warning.main';
    return 'error.main';
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 2, sm: 1.5 } }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Student Engagement Index</CardTitle>
            <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>
              Measured attendance and graded-work metrics
            </CardDescription>
          </Box>
          <Box sx={{ textAlign: 'center', flexShrink: 0 }}>
            <Box sx={{ fontSize: { xs: '3rem', sm: '2.25rem', md: '1.875rem' }, fontWeight: 700, color: getScoreColor(overallEngagement) }}>
              {overallEngagement === null ? 'Unavailable' : `${overallEngagement}%`}
            </Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: 0.5 }}>Overall Score</Box>
          </Box>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2.5, md: 2 } }}>
          {engagementMetrics.map((metric) => (
            <Box key={metric.category} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 2, sm: 1.5 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                  <Box component="span" sx={{ fontWeight: 500, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{metric.category}</Box>
                  {getTrendIcon(metric.trend)}
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                  <Box component="span" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' }, color: getScoreColor(metric.score) }}>
                    {metric.score === null ? 'Unavailable' : `${metric.score}%`}
                  </Box>
                  {getTrendBadge(metric.change, metric.trend)}
                </Box>
              </Box>
              {metric.score !== null && (
                <Progress value={metric.score} sx={{ height: { md: 8 } }} />
              )}
              <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary' }}>{metric.description}</Box>
            </Box>
          ))}
        </Box>

        <Box sx={{ borderRadius: 2, bgcolor: 'action.hover', p: { xs: 3, sm: 2.5, md: 2 } }}>
          <Box component="h4" sx={{ fontWeight: 500, mb: { xs: 1.5, sm: 1 }, fontSize: { xs: '1.125rem', sm: '1rem' } }}>Engagement Status</Box>
          <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>
            {overallEngagement === null
              ? "No engagement metrics are available yet."
              : overallEngagement >= 90
              ? "Excellent measured engagement. Attendance and graded work are strong."
              : overallEngagement >= 75
              ? "Good engagement. Some areas could use improvement."
              : overallEngagement >= 60
              ? "Moderate engagement. Consider intervention strategies."
              : "Low engagement. Immediate attention required."}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
