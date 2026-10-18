/**
 * Grade Entry
 * Enter and manage student grades
 */

import { useState } from "react";

import GradeIcon from "@mui/icons-material/Grade";

import BarChartIcon from "@mui/icons-material/BarChart";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClassGrades, useGradeStatistics } from "@/hooks/queries/useGrades";

import Box from "@mui/material/Box";

// Shape of a row from GET /grades (backend grades-reads.service.ts): marks_obtained/
// max_marks/letter_grade plus the nested `students` object. The portal previously read
// score/max_score/grade_letter/student_name, which the backend never sends.
interface GradeRow { id: string; student_id: string; students?: { first_name?: string; last_name?: string; admission_number?: string }; marks_obtained: number; max_marks: number; letter_grade?: string | null; }
interface GradeStats { average: number; highest: number; lowest: number; passRate: number; }

function studentLabel(entry: GradeRow): string {
  const s = entry.students;
  const full = `${s?.first_name ?? ""} ${s?.last_name ?? ""}`.trim();
  return full || s?.admission_number || entry.student_id;
}

export default function GradeEntry() {

  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [assessmentId, setAssessmentId] = useState("");

  const { data: grades, isLoading, error: gradesError, refetch: refetchGrades } = useClassGrades(classId, subjectId, assessmentId);
  const { data: stats, error: statsError, refetch: refetchStats } = useGradeStatistics(classId, subjectId, assessmentId);

  const typedGrades = (grades || []) as unknown as GradeRow[];
  const typedStats = (stats || { average: 0, highest: 0, lowest: 0, passRate: 0 }) as unknown as GradeStats;

  const error = gradesError || statsError;
  // INV-TRUTH-001: failed grade/statistics reads cannot become zero achievement KPIs.
  if (error) return <ErrorState error={error} retry={() => { void Promise.all([refetchGrades(), refetchStats()]); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grade Entry" description="Enter and manage student grades" />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Class ID</Label>
          <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Subject ID</Label>
          <Input value={subjectId} onChange={(e) => setSubjectId(e.target.value)} placeholder="Enter subject ID..." />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Assessment ID</Label>
          <Input value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)} placeholder="Enter assessment ID..." />
        </Box>
      </Box>

      {classId && subjectId && assessmentId && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Average</CardTitle>
                <BarChartIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.average?.toFixed(1) || 0}%</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Highest</CardTitle>
                <GradeIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.highest || 0}%</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Lowest</CardTitle>
                <GradeIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.lowest || 0}%</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pass Rate</CardTitle>
                <BarChartIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.passRate?.toFixed(0) || 0}%</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Student Grades</CardTitle><CardDescription>{typedGrades.length} entries</CardDescription></CardHeader>
            <CardContent>
              {error ? (
                <ErrorState error={error as Error} title="Failed to load grades" message="Unable to load grades for this selection. Please try again." sx={{ minHeight: '200px' }} />
              ) : isLoading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
              ) : typedGrades.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead sx={{ textAlign: 'center' }}>Score</TableHead><TableHead sx={{ textAlign: 'center' }}>Max</TableHead><TableHead sx={{ textAlign: 'center' }}>%</TableHead><TableHead sx={{ textAlign: 'center' }}>Grade</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedGrades.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{studentLabel(entry)}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{entry.marks_obtained}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{entry.max_marks}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{entry.max_marks > 0 ? Math.round((entry.marks_obtained / entry.max_marks) * 100) : 0}%</TableCell>
                        <TableCell sx={{ textAlign: 'center', fontWeight: 700 }}>{entry.letter_grade || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><GradeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No grades entered yet</p></Box>)}
            </CardContent>
          </Card>
        </>
      )}

      {!classId && !subjectId && !assessmentId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <GradeIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Select Class, Subject &amp; Assessment</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter the IDs above to view and manage grades</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
