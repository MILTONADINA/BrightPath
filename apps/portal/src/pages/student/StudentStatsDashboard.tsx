/**
 * Student Statistics Dashboard
 * View comprehensive student performance stats
 */

import { useState } from "react";

import BarChartIcon from "@mui/icons-material/BarChart";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStudentStats } from "@/hooks/useStudentStats";

import Box from "@mui/material/Box";

interface SubjectStat { code: string; name: string; averageScore: number; assessmentCount: number; }

export default function StudentStatsDashboard() {
  const [studentId, setStudentId] = useState("");

  const { data: stats, isLoading, error, refetch } = useStudentStats(studentId);

  const typedStats = stats as { totalAssessments?: number; averagePercentage?: number; passRate?: number; trend?: string; trendPercentage?: number; subjectStats?: SubjectStat[]; classComparison?: { studentAverage: number; classAverage: number; position?: number; totalStudents?: number } } | null;

  // INV-TRUTH-001: a failed statistics read is not a genuine zero-assessment,
  // 0%-average student record.
  if (studentId && !isLoading && error) return <ErrorState error={error}
    title="Failed to load student statistics" retry={() => void refetch()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Student Statistics" description="View comprehensive student performance" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Student ID</Label>
        <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID to view stats..." />
      </Box>

      {studentId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
      )}

      {studentId && !isLoading && typedStats && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessments</CardTitle>
                <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalAssessments || 0}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Average</CardTitle>
                <BarChartIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.averagePercentage?.toFixed(1) || 0}%</Box><Progress value={typedStats.averagePercentage || 0} sx={{ mt: 1, height: 8 }} /></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pass Rate</CardTitle>
                <BarChartIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.passRate?.toFixed(0) || 0}%</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Trend</CardTitle>
                {typedStats.trend === "improving" ? <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> : <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />}
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${typedStats.trend === "improving" ? "text-green-600" : typedStats.trend === "declining" ? "text-red-600" : "text-gray-600"}`}>
                  {typedStats.trend || "stable"}
                </div>
                {typedStats.trendPercentage && <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{typedStats.trendPercentage > 0 ? "+" : ""}{typedStats.trendPercentage.toFixed(1)}%</Box>}
              </CardContent>
            </Card>
          </Box>

          {typedStats.classComparison && (
            <Card>
              <CardHeader><CardTitle>Class Comparison</CardTitle></CardHeader>
              <CardContent>
                <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2, textAlign: 'center' }}>
                  <Box sx={{ p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{typedStats.classComparison.studentAverage?.toFixed(1)}%</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Your Average</Box></Box>
                  <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.classComparison.classAverage?.toFixed(1)}%</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class Average</Box></Box>
                  <Box sx={{ p: 2, bgcolor: 'green.50', borderRadius: '8px' }}><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>#{typedStats.classComparison.position || "-"}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Position</Box></Box>
                  <Box sx={{ p: 2, bgcolor: 'purple.50', borderRadius: '8px' }}><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.classComparison.totalStudents || 0}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Students</Box></Box>
                </Box>
              </CardContent>
            </Card>
          )}

          {typedStats.subjectStats && typedStats.subjectStats.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Subject Performance</CardTitle><CardDescription>{typedStats.subjectStats.length} subjects</CardDescription></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Code</TableHead><TableHead sx={{ textAlign: 'center' }}>Assessments</TableHead><TableHead sx={{ textAlign: 'right' }}>Average</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedStats.subjectStats.map((subj) => (
                      <TableRow key={subj.code}>
                        <TableCell sx={{ fontWeight: 500 }}>{subj.name}</TableCell>
                        <TableCell><Badge variant="outline">{subj.code}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{subj.assessmentCount}</TableCell>
                        <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{subj.averageScore?.toFixed(1)}%</TableCell>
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
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <BarChartIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Student ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter a student ID above to view their performance statistics.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
