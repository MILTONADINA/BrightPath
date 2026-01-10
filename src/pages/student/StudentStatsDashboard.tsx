/**
 * Student Statistics Dashboard
 * View comprehensive student performance stats
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import BarChartIcon from "@mui/icons-material/BarChart";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStudentStats } from "@/hooks/useStudentStats";
import { useTranslation } from "react-i18next";

interface SubjectStat { code: string; name: string; averageScore: number; assessmentCount: number; }

export default function StudentStatsDashboard() {
  const { t } = useTranslation('pages');
  const [studentId, setStudentId] = useState("");

  const { data: stats, isLoading, error: statsError } = useStudentStats(studentId);

  const typedStats = stats as { totalAssessments?: number; averagePercentage?: number; passRate?: number; trend?: string; trendPercentage?: number; subjectStats?: SubjectStat[]; classComparison?: { studentAverage: number; classAverage: number; position?: number; totalStudents?: number } } | null;

  return (
    <div className="space-y-6">
      <PageHeader title="Student Statistics" description="View comprehensive student performance" />

      <div className="space-y-2 max-w-md">
        <Label>Student ID</Label>
        <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID to view stats..." />
      </div>

      {studentId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {studentId && !isLoading && typedStats && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Assessments</CardTitle>
                <SchoolIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedStats.totalAssessments || 0}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average</CardTitle>
                <BarChartIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.averagePercentage?.toFixed(1) || 0}%</div><Progress value={typedStats.averagePercentage || 0} className="mt-2 h-2" /></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
                <BarChartIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.passRate?.toFixed(0) || 0}%</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Trend</CardTitle>
                {typedStats.trend === "improving" ? <TrendingUpIcon className="h-4 w-4 text-green-500" /> : <TrendingDownIcon className="h-4 w-4 text-red-500" />}
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${typedStats.trend === "improving" ? "text-green-600" : typedStats.trend === "declining" ? "text-red-600" : "text-gray-600"}`}>
                  {typedStats.trend || "stable"}
                </div>
                {typedStats.trendPercentage && <p className="text-xs text-muted-foreground">{typedStats.trendPercentage > 0 ? "+" : ""}{typedStats.trendPercentage.toFixed(1)}%</p>}
              </CardContent>
            </Card>
          </div>

          {typedStats.classComparison && (
            <Card>
              <CardHeader><CardTitle>Class Comparison</CardTitle></CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-4 text-center">
                  <div className="p-4 bg-blue-50 rounded-lg"><div className="text-2xl font-bold text-blue-600">{typedStats.classComparison.studentAverage?.toFixed(1)}%</div><div className="text-sm text-muted-foreground">Your Average</div></div>
                  <div className="p-4 bg-muted rounded-lg"><div className="text-2xl font-bold">{typedStats.classComparison.classAverage?.toFixed(1)}%</div><div className="text-sm text-muted-foreground">Class Average</div></div>
                  <div className="p-4 bg-green-50 rounded-lg"><div className="text-2xl font-bold text-green-600">#{typedStats.classComparison.position || "-"}</div><div className="text-sm text-muted-foreground">Position</div></div>
                  <div className="p-4 bg-purple-50 rounded-lg"><div className="text-2xl font-bold text-purple-600">{typedStats.classComparison.totalStudents || 0}</div><div className="text-sm text-muted-foreground">Students</div></div>
                </div>
              </CardContent>
            </Card>
          )}

          {typedStats.subjectStats && typedStats.subjectStats.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Subject Performance</CardTitle><CardDescription>{typedStats.subjectStats.length} subjects</CardDescription></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Code</TableHead><TableHead className="text-center">Assessments</TableHead><TableHead className="text-right">Average</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedStats.subjectStats.map((subj) => (
                      <TableRow key={subj.code}>
                        <TableCell className="font-medium">{subj.name}</TableCell>
                        <TableCell><Badge variant="outline">{subj.code}</Badge></TableCell>
                        <TableCell className="text-center">{subj.assessmentCount}</TableCell>
                        <TableCell className="text-right font-bold">{subj.averageScore?.toFixed(1)}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!studentId && (
        <Card>
          <CardContent className="py-12 text-center">
            <BarChartIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Student ID</h3>
            <p className="text-muted-foreground">Enter a student ID above to view their performance statistics.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
