import { useQuery } from "@tanstack/react-query";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from "recharts";
import { Badge } from "@/components/ui/badge";
import { getConfig } from "@/lib/config";

export function DepartmentAnalytics() {
  const { profile } = useAuth();

  // Fetch department info
  const { data: department } = useQuery({
    queryKey: ["hod-department", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      const { data, error } = await supabase
        .from("departments")
        .select(`
          id,
          school_id,
          name,
          code,
          description,
          hod_id,
          created_at,
          updated_at
        `)
        .eq("hod_id", profile.id)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        throw new Error('No department found for this user. You may not be assigned as Head of Department.');
      }
      return data;
    },
    enabled: !!profile?.id,
  });

  // Fetch mean scores for department
  interface MeanScore {
    subject_code: string;
    mean_value: string | number;
    terms?: { name: string } | null;
  }
  const { data: meanScores } = useQuery({
    queryKey: ["department-mean-scores", department?.id],
    queryFn: async () => {
      if (!department?.id) return [];
      const { data, error } = await supabase
        .from("mean_score_cache")
        .select("*, terms!inner(name)")
        .eq("scope", "department")
        .eq("scope_id", department.id)
        .order("computed_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as MeanScore[];
    },
    enabled: !!department?.id,
  });

  // Fetch assessment coverage
  interface Coverage {
    subject_code: string;
    planned_assessments: number;
    completed_assessments: number;
    coverage_percentage: string | number | null;
    terms?: { name: string } | null;
  }
  const { data: coverage } = useQuery({
    queryKey: ["assessment-coverage", department?.id],
    queryFn: async () => {
      if (!department?.id) return [];
      const config = getConfig();
      const { data, error } = await supabase
        .from("assessment_coverage")
        .select("*, terms!inner(name)")
        .eq("department_id", department.id)
        .order("updated_at", { ascending: false })
        .range(0, config.database.queryLimit - 1);
      if (error) throw error;
      return data as Coverage[];
    },
    enabled: !!department?.id,
  });

  // Fetch department courses count
  interface Course {
    id: string;
    name: string;
    code: string;
    [key: string]: unknown;
  }
  const { data: courses } = useQuery({
    queryKey: ["department-courses", department?.id],
    queryFn: async () => {
      if (!department?.id) return [];
      const config = getConfig();
      const { data, error } = await supabase
        .from("courses")
        .select(`
          id,
          program_id,
          department_id,
          name,
          code,
          credits,
          created_at
        `)
        .eq("department_id", department.id)
        .range(0, config.database.queryLimit - 1);
      if (error) throw error;
      return data as Course[];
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
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{department.name} Department</h2>
        <p className="text-muted-foreground">Analytics and performance insights</p>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Department Mean</CardTitle>
            <GpsFixedIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{averageMean.toFixed(1)}%</div>
            <Badge variant={averageMean >= 50 ? "default" : "destructive"} className="mt-2">
              {averageMean >= 50 ? <TrendingUpIcon className="mr-1 h-3 w-3" /> : <TrendingDownIcon className="mr-1 h-3 w-3" />}
              {averageMean >= 50 ? "Good" : "Needs Attention"}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Assessment Coverage</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallCoverage.toFixed(0)}%</div>
            <Badge variant={overallCoverage >= 70 ? "default" : "secondary"} className="mt-2">
              {overallCoverage >= 70 ? "On Track" : "Behind Schedule"}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Courses</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{courses?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">In department</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Subjects Tracked</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{meanScores?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">With performance data</p>
          </CardContent>
        </Card>
      </div>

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
    </div>
  );
}
