import { useQuery } from "@tanstack/react-query";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  fetchDepartmentForHOD,
  fetchDepartmentMeanScores,
  fetchDepartmentAssessmentCoverage,
  fetchDepartmentCoursesList,
  type DepartmentMeanScore,
  type DepartmentCoverageItem,
  type DepartmentAnalyticsCourse,
} from "@/lib/api/hod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

export function DepartmentAnalytics() {
  const { profile } = useAuth();

  // Fetch department info
  const { data: department } = useQuery({
    queryKey: ["hod-department", profile?.id],
    queryFn: () => fetchDepartmentForHOD(),
    enabled: !!profile?.id,
  });

  // Fetch mean scores for department
  const { data: meanScores } = useQuery({
    queryKey: ["department-mean-scores", department?.id],
    queryFn: () => {
      if (!department?.id) return [];
      return fetchDepartmentMeanScores(department.id);
    },
    enabled: !!department?.id,
  });

  // Fetch assessment coverage
  const { data: coverage } = useQuery({
    queryKey: ["assessment-coverage", department?.id],
    queryFn: () => {
      if (!department?.id) return [];
      return fetchDepartmentAssessmentCoverage(department.id);
    },
    enabled: !!department?.id,
  });

  // Fetch department courses count
  const { data: courses } = useQuery({
    queryKey: ["department-courses", department?.id],
    queryFn: () => {
      if (!department?.id) return [];
      return fetchDepartmentCoursesList(department.id);
    },
    enabled: !!department?.id,
  });

  const chartData = meanScores?.map((ms) => ({
    subject: ms.subject_code,
    mean: parseFloat(String(ms.mean_value)),
    term: ms.terms?.name || "Unknown",
  })) || [];

  const coverageData = coverage?.map((c) => ({
    subject: c.subject_code,
    planned: c.planned_assessments,
    completed: c.completed_assessments,
    percentage: parseFloat(String(c.coverage_percentage || 0)),
    term: c.terms?.name || "Unknown",
  })) || [];

  const overallCoverage = coverage?.length
    ? coverage.reduce((acc, c) => acc + parseFloat(String(c.coverage_percentage || 0)), 0) / coverage.length
    : 0;

  const averageMean = meanScores?.length
    ? meanScores.reduce((acc, ms) => acc + parseFloat(String(ms.mean_value)), 0) / meanScores.length
    : 0;

  if (!department) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Department Analytics</CardTitle>
          <CardDescription>No department assigned</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h2" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.025em' }}>{department.name} Department</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Analytics and performance insights</Box>
      </div>

      {/* Key Metrics */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Department Mean</CardTitle>
            <GpsFixedIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{averageMean.toFixed(1)}%</Box>
            <Badge variant={averageMean >= 50 ? "default" : "destructive"} sx={{ mt: 1 }}>
              {averageMean >= 50 ? <TrendingUpIcon sx={{ mr: 0.5, height: 12, width: 12 }} /> : <TrendingDownIcon sx={{ mr: 0.5, height: 12, width: 12 }} />}
              {averageMean >= 50 ? "Good" : "Needs Attention"}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessment Coverage</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overallCoverage.toFixed(0)}%</Box>
            <Badge variant={overallCoverage >= 70 ? "default" : "secondary"} sx={{ mt: 1 }}>
              {overallCoverage >= 70 ? "On Track" : "Behind Schedule"}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Courses</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{courses?.length || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>In department</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subjects Tracked</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{meanScores?.length || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>With performance data</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Mean Scores Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Subject Performance</CardTitle>
          <CardDescription>Average scores by subject</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="subject" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="mean" fill="hsl(var(--primary))" name="Mean Score (%)" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Assessment Coverage Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Coverage</CardTitle>
          <CardDescription>Planned vs completed assessments</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={coverageData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="subject" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="planned" fill="hsl(var(--muted))" name="Planned" />
              <Bar dataKey="completed" fill="hsl(var(--primary))" name="Completed" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Coverage Percentage Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Coverage Trend</CardTitle>
          <CardDescription>Assessment completion percentage by subject</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={coverageData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="subject" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="percentage" stroke="hsl(var(--primary))" name="Coverage %" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </Box>
  );
}
