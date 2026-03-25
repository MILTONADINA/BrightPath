/**
 * Student Grades Page
 * View released grades and track progress
 */

import { useState, useMemo } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
// import { supabase } from "@/integrations/supabase/client"; // Removed
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudentProfile, useStudentGrades, useStudentTerms } from "@/hooks/useStudentPortal";
import { DetailedGrade } from "@/lib/api/student-portal";
import Box from "@mui/material/Box";

/* 
interface GradeWithDetails { // Replaced by DetailedGrade
  ...
} 
*/

interface SubjectPerformance {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  grades: DetailedGrade[];
  average: number;
  letterGrade: string;
}

const StudentGrades = () => {

  const { profile } = useAuth(); // profile used by hooks internally now mostly
  const [selectedTermId, setSelectedTermId] = useState<string>("all");

  // Get student ID
  const { data: studentData, isLoading: studentLoading } = useStudentProfile();

  // Get terms
  const { data: terms, isLoading: termsLoading } = useStudentTerms();

  // Get released grades for student
  const { data: grades, isLoading: gradesLoading } = useStudentGrades(studentData?.id, selectedTermId);

  // Group grades by subject and calculate performance
  const subjectPerformance = useMemo(() => {
    if (!grades) return [];

    const subjectMap = new Map<string, SubjectPerformance>();

    grades.forEach((grade) => {
      if (!grade.subjects) return;

      const course = grade.subjects;
      const existing = subjectMap.get(course.id);

      if (existing) {
        existing.grades.push(grade);
      } else {
        subjectMap.set(course.id, {
          subjectId: course.id,
          subjectName: course.name,
          subjectCode: course.code,
          grades: [grade],
          average: 0,
          letterGrade: "",
        });
      }
    });

    // Calculate averages
    subjectMap.forEach((subject) => {
      if (subject.grades.length > 0) {
        const totalScore = subject.grades.reduce(
          (sum, g) => sum + Number(g.marks_obtained || 0),
          0
        );
        const totalPossible = subject.grades.reduce(
          (sum, g) => sum + Number(g.assessments?.max_marks || 100),
          0
        );
        const percentage = totalPossible > 0 ? (totalScore / totalPossible) * 100 : 0;
        subject.average = Math.round(percentage * 10) / 10;
        subject.letterGrade = calculateGrade(percentage);
      }
    });

    return Array.from(subjectMap.values()).sort((a, b) =>
      a.subjectName.localeCompare(b.subjectName)
    );
  }, [grades]);

  // Calculate overall stats
  const overallStats = useMemo(() => {
    if (subjectPerformance.length === 0) {
      return { average: 0, grade: "N/A", totalGrades: 0 };
    }

    const totalAverage =
      subjectPerformance.reduce((sum, s) => sum + s.average, 0) /
      subjectPerformance.length;
    const totalGrades = grades?.length || 0;

    return {
      average: Math.round(totalAverage * 10) / 10,
      grade: calculateGrade(totalAverage),
      totalGrades,
    };
  }, [subjectPerformance, grades]);

  const isLoading = studentLoading || termsLoading || gradesLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
        </Box>
      </Box>
    );
  }

  if (!studentData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Grades & Progress"
          description="View your released grades and track progress"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Grades & Progress"
        description="View your released grades and track progress"
      />

      {/* Term Selector */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Select Term:</Box>
            <Select value={selectedTermId} onValueChange={setSelectedTermId}>
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue placeholder="All Terms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name} {term.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Overall Summary */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overall Average</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{overallStats.average}%</Box>
            <Progress value={overallStats.average} sx={{ mt: 1, height: 8 }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overall Grade</CardTitle>
            <EmojiEventsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{overallStats.grade}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
              Based on {subjectPerformance.length} subjects
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Grades</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{overallStats.totalGrades}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
              Released assessments
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Subject Performance */}
      {subjectPerformance.length > 0 ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {subjectPerformance.map((subject) => (
            <Card key={subject.subjectId}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MenuBookIcon sx={{ height: 20, width: 20 }} />
                      {subject.subjectName} ({subject.subjectCode})
                    </CardTitle>
                    <CardDescription>
                      Average: {subject.average}% • Grade: {subject.letterGrade}
                    </CardDescription>
                  </div>
                  <Badge variant={subject.average >= 50 ? "default" : "destructive"}>
                    {subject.letterGrade}
                  </Badge>
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {subject.grades.map((grade) => {
                    const percentage = grade.assessments?.max_marks
                      ? (Number(grade.marks_obtained) / Number(grade.assessments.max_marks)) * 100
                      : 0;
                    const isPass = percentage >= 50;

                    return (
                      <Box
                        key={grade.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box component="p" sx={{ fontWeight: 500 }}>{grade.assessments?.name}</Box>
                            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                              {grade.assessments?.type}
                            </Badge>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                            <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                            {grade.assessments?.due_date &&
                              format(new Date(grade.assessments.due_date), "MMM d, yyyy")}
                            {grade.assessments?.terms?.name && (
                              <span>• {grade.assessments.terms.name}</span>
                            )}
                          </Box>
                          {grade.remarks && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontStyle: 'italic' }}>
                              "{grade.remarks}"
                            </Box>
                          )}
                        </Box>
                        <Box sx={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>
                            {grade.marks_obtained}/{grade.assessments?.max_marks || 100}
                          </Box>
                          <Badge
                            variant={isPass ? "default" : "destructive"}
                            sx={{ fontSize: '0.75rem' }}
                          >
                            {grade.grade} ({Math.round(percentage)}%)
                          </Badge>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
                <Progress value={subject.average} sx={{ mt: 2, height: 8 }} />
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 1 }}>No grades available yet</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Grades will appear here once they are released by your teachers.
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

// Helper function to calculate grade from percentage
function calculateGrade(percentage: number): string {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "A-";
  if (percentage >= 75) return "B+";
  if (percentage >= 70) return "B";
  if (percentage >= 65) return "B-";
  if (percentage >= 60) return "C+";
  if (percentage >= 55) return "C";
  if (percentage >= 50) return "C-";
  if (percentage >= 45) return "D+";
  if (percentage >= 40) return "D";
  return "E";
}

export default StudentGrades;
