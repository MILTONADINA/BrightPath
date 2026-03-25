import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useMeanScores } from "@/hooks/useMeanScores";
import { Box } from "@mui/material";

interface HODDashboardProps {
  departmentId: string;
  termId: string;
}

export function HODDashboard({ departmentId, termId }: HODDashboardProps) {
  const { isLoading } = useMeanScores(departmentId, termId);

  // Mock data for demonstration
  const departmentStats = {
    meanScore: 72.5,
    previousMean: 68.3,
    coverage: 85,
    classesVerified: 8,
    totalClasses: 12,
    outliers: 2,
  };

  const classMeans = [
    { class: "Form 1A", mean: 78.5, departmentMean: 72.5, variance: +6.0, trend: "up" },
    { class: "Form 1B", mean: 65.2, departmentMean: 72.5, variance: -7.3, trend: "down" },
    { class: "Form 2A", mean: 75.8, departmentMean: 72.5, variance: +3.3, trend: "up" },
    { class: "Form 2B", mean: 70.1, departmentMean: 72.5, variance: -2.4, trend: "down" },
  ];

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Department Overview */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Department Mean</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{departmentStats.meanScore}%</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', fontSize: '0.75rem', color: 'text.secondary' }}>
              <TrendingUpIcon sx={{ mr: 0.5, height: 12, width: 12, color: 'success.main' }} />
              +{(departmentStats.meanScore - departmentStats.previousMean).toFixed(1)} from last term
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessment Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{departmentStats.coverage}%</Box>
            <Progress value={departmentStats.coverage} sx={{ mt: 1, height: 8 }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Classes Verified</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {departmentStats.classesVerified}/{departmentStats.totalClasses}
            </Box>
            <Progress 
              value={(departmentStats.classesVerified / departmentStats.totalClasses) * 100} 
              sx={{ mt: 1, height: 8 }} 
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outlier Classes</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{departmentStats.outliers}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Need attention</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Class Performance Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Class Performance vs Department Mean</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {classMeans.map((classData) => {
              const isOutlier = Math.abs(classData.variance) > 5;
              return (
                <Box key={classData.class} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>{classData.class}</Box>
                      {isOutlier && (
                        <Badge variant="destructive" sx={{ fontSize: '0.75rem' }}>
                          <WarningIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
                          Outlier
                        </Badge>
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '0.875rem' }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>{classData.mean}%</Box>
                      <Box component="span" sx={{ color: classData.variance > 0 ? 'success.main' : 'error.main' }}>
                        {classData.variance > 0 ? "+" : ""}{classData.variance.toFixed(1)}%
                      </Box>
                      {classData.trend === "up" ? (
                        <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                      ) : (
                        <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                      )}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Box sx={{ flex: 1 }}>
                      <Progress value={classData.mean} sx={{ height: 8 }} />
                    </Box>
                    <Box sx={{ width: 80, fontSize: '0.75rem', color: 'text.secondary', textAlign: 'right' }}>
                      vs {classData.departmentMean}% dept
                    </Box>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      {/* Assessment Coverage by Subject */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Coverage by Subject</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {[
              { subject: "Mathematics", planned: 3, completed: 3, coverage: 100 },
              { subject: "English", planned: 4, completed: 3, coverage: 75 },
              { subject: "Science", planned: 3, completed: 2, coverage: 67 },
            ].map((subject) => (
              <Box key={subject.subject} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ fontWeight: 500 }}>{subject.subject}</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {subject.completed}/{subject.planned} completed
                    </Box>
                    {subject.coverage === 100 && (
                      <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                    )}
                  </Box>
                </Box>
                <Progress value={subject.coverage} sx={{ height: 8 }} />
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
