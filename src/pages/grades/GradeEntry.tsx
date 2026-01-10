/**
 * Grade Entry
 * Enter and manage student grades
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import GradeIcon from "@mui/icons-material/Grade";

import BarChartIcon from "@mui/icons-material/BarChart";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClassGrades, useGradeStatistics } from "@/hooks/queries/useGrades";
import { useTranslation } from "react-i18next";

interface GradeEntry { id: string; student_id: string; student_name?: string; score: number; max_score: number; grade_letter?: string; }
interface GradeStats { average: number; highest: number; lowest: number; passRate: number; }

export default function GradeEntry() {
  const { t } = useTranslation('pages');
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [assessmentId, setAssessmentId] = useState("");

  const { data: grades, isLoading, error: gradesError } = useClassGrades(classId, subjectId, assessmentId);
  const { data: stats, error: statsError } = useGradeStatistics(classId, subjectId, assessmentId);

  const typedGrades = (grades || []) as unknown as GradeEntry[];
  const typedStats = (stats || { average: 0, highest: 0, lowest: 0, passRate: 0 }) as unknown as GradeStats;

  return (
    <div className="space-y-6">
      <PageHeader title="Grade Entry" description="Enter and manage student grades" />

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Class ID</Label>
          <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
        </div>
        <div className="space-y-2">
          <Label>Subject ID</Label>
          <Input value={subjectId} onChange={(e) => setSubjectId(e.target.value)} placeholder="Enter subject ID..." />
        </div>
        <div className="space-y-2">
          <Label>Assessment ID</Label>
          <Input value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)} placeholder="Enter assessment ID..." />
        </div>
      </div>

      {classId && subjectId && assessmentId && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average</CardTitle>
                <BarChartIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedStats.average?.toFixed(1) || 0}%</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Highest</CardTitle>
                <GradeIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.highest || 0}%</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Lowest</CardTitle>
                <GradeIcon className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-red-600">{typedStats.lowest || 0}%</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
                <BarChartIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.passRate?.toFixed(0) || 0}%</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Student Grades</CardTitle><CardDescription>{typedGrades.length} entries</CardDescription></CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
              ) : typedGrades.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead className="text-center">Score</TableHead><TableHead className="text-center">Max</TableHead><TableHead className="text-center">%</TableHead><TableHead className="text-center">Grade</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedGrades.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-medium">{entry.student_name || entry.student_id}</TableCell>
                        <TableCell className="text-center">{entry.score}</TableCell>
                        <TableCell className="text-center">{entry.max_score}</TableCell>
                        <TableCell className="text-center">{((entry.score / entry.max_score) * 100).toFixed(0)}%</TableCell>
                        <TableCell className="text-center font-bold">{entry.grade_letter || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground"><GradeIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No grades entered yet</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      {!classId && !subjectId && !assessmentId && (
        <Card>
          <CardContent className="py-12 text-center">
            <GradeIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Select Class, Subject & Assessment</h3>
            <p className="text-muted-foreground">Enter the IDs above to view and manage grades</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
