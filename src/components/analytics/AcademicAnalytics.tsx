import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAcademicAnalytics, useGradeChartData } from "@/hooks/useAnalytics";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { BookOpen, TrendingUp, Award, BarChart3 } from "lucide-react";

export function AcademicAnalytics() {
  const { data: analytics, isLoading } = useAcademicAnalytics();
  const { data: gradeChartData } = useGradeChartData();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="h-4 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-muted animate-pulse rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <div className="h-6 bg-muted animate-pulse rounded"></div>
          </CardHeader>
          <CardContent>
            <div className="h-64 bg-muted animate-pulse rounded"></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#6B7280'];

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Total Assessments</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.totalAssessments || 0}</p>
            <p className="text-xs text-muted-foreground">
              All assessments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Average Grade</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">B+</p>
            <p className="text-xs text-muted-foreground">
              Overall performance
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Pass Rate</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">87%</p>
            <p className="text-xs text-muted-foreground">
              Students passing
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-blue-500" />
              <p className="text-sm text-muted-foreground">Top Subject</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-500">Math</p>
            <p className="text-xs text-muted-foreground">
              Highest average
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Grade Distribution Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Grade Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={(gradeChartData?.labels || []).map((label, index) => ({
                  grade: label,
                  count: gradeChartData?.datasets?.[0]?.data?.[index] || 0
                }))}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ grade, count }) => `${grade}: ${count}`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="count"
              >
                {(gradeChartData?.labels || []).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Subject Performance */}
      <Card>
        <CardHeader>
          <CardTitle>Subject Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analytics?.subjectPerformance?.map((subject, index) => (
              <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="font-medium">{subject.subject}</p>
                  <p className="text-sm text-muted-foreground">
                    {subject.count} assessments
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold">{subject.average.toFixed(1)}%</p>
                  <p className="text-xs text-muted-foreground">
                    Average score
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Performance Trends */}
      <Card>
        <CardHeader>
          <CardTitle>Performance Trends</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium">Improvement Areas</p>
              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>Mathematics</span>
                  <span className="text-success">+15%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Science</span>
                  <span className="text-success">+8%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>English</span>
                  <span className="text-success">+5%</span>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Attention Needed</p>
              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>Kiswahili</span>
                  <span className="text-destructive">-3%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>History</span>
                  <span className="text-warning">-1%</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
