/**
 * Sub-components for TeacherAnalytics page
 */

import Box from "@mui/material/Box";
import BarChartIcon from "@mui/icons-material/BarChart";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

export interface ClassPerformance {
  classId: string;
  className: string;
  courseName: string;
  courseCode: string;
  studentCount: number;
  averageScore: number;
  passRate: number;
  totalAssessments: number;
  submissionRate: number;
}

interface OverallStats {
  avgScore: number;
  avgPassRate: number;
  totalStudents: number;
  totalAssessments: number;
}

interface AssignmentStatsData {
  total: number;
  graded: number;
  submitted: number;
  overdue: number;
}

export function OverallStatsCards({ stats }: { stats: OverallStats }) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Total Students</CardTitle>
          <PeopleIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalStudents}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Across all classes</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Average Score</CardTitle>
          <TrendingUpIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.avgScore}%</Box>
          <Progress value={stats.avgScore} sx={{ mt: 1, height: 4 }} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Pass Rate</CardTitle>
          <SchoolIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.avgPassRate}%</Box>
          <Progress value={stats.avgPassRate} sx={{ mt: 1, height: 4 }} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle className="text-sm" sx={{ fontWeight: 500 }}>Assessments</CardTitle>
          <DescriptionIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalAssessments}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Created this term</Box>
        </CardContent>
      </Card>
    </Box>
  );
}

export function AssignmentCompletionCard({ stats }: { stats: AssignmentStatsData }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BarChartIcon sx={{ height: 20, width: 20 }} />
          Assignment Completion
        </CardTitle>
        <CardDescription>Track student progress on assignments</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
          <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Assignments</Box>
          </Box>
          <Box sx={{ textAlign: 'center', p: 2, bgcolor: '#dcfce7', borderRadius: 2 }}>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#15803d' }}>{stats.graded}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: '#16a34a' }}>Graded</Box>
          </Box>
          <Box sx={{ textAlign: 'center', p: 2, bgcolor: '#fef9c3', borderRadius: 2 }}>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#a16207' }}>{stats.submitted}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: '#ca8a04' }}>Awaiting Grading</Box>
          </Box>
          <Box sx={{ textAlign: 'center', p: 2, bgcolor: '#fee2e2', borderRadius: 2 }}>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#b91c1c' }}>{stats.overdue}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: '#dc2626' }}>Overdue</Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export function ClassPerformanceCard({ filteredPerformance }: { filteredPerformance: ClassPerformance[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TrendingUpIcon sx={{ height: 20, width: 20 }} />
          Class Performance
        </CardTitle>
        <CardDescription>Performance breakdown by class</CardDescription>
      </CardHeader>
      <CardContent>
        {filteredPerformance.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {filteredPerformance.map((perf, index) => (
              <Box
                key={`${perf.classId}-${perf.courseCode}-${index}`}
                sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Box>
                    <Box component="h3" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                      <SchoolIcon sx={{ height: 16, width: 16 }} />
                      {perf.className}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MenuBookIcon sx={{ height: 12, width: 12 }} />
                      {perf.courseName} ({perf.courseCode})
                    </Box>
                  </Box>
                  <Badge variant="outline">
                    <PeopleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                    {perf.studentCount} students
                  </Badge>
                </Box>

                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
                  <Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Average Score</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.averageScore}%</Box>
                      {perf.averageScore >= 70 ? (
                        <TrendingUpIcon sx={{ height: 16, width: 16, color: "#388e3c" }} />
                      ) : perf.averageScore >= 50 ? (
                        <TrendingUpIcon sx={{ height: 16, width: 16, color: "#f57c00" }} />
                      ) : (
                        <TrendingDownIcon sx={{ height: 16, width: 16, color: "error.main" }} />
                      )}
                    </Box>
                    <Progress value={perf.averageScore} sx={{ height: 4, mt: 0.5 }} />
                  </Box>

                  <Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Pass Rate</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.passRate}%</Box>
                      {perf.passRate >= 80 ? (
                        <CheckCircleIcon sx={{ height: 16, width: 16, color: "#388e3c" }} />
                      ) : (
                        <ErrorIcon sx={{ height: 16, width: 16, color: "#f57c00" }} />
                      )}
                    </Box>
                    <Progress value={perf.passRate} sx={{ height: 4, mt: 0.5 }} />
                  </Box>

                  <Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Submission Rate</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.submissionRate}%</Box>
                    </Box>
                    <Progress value={perf.submissionRate} sx={{ height: 4, mt: 0.5 }} />
                  </Box>

                  <Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Assessments</Box>
                    <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{perf.totalAssessments}</Box>
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <BarChartIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
            <p>No performance data available yet</p>
            <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Create assessments and enter grades to see analytics</Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
