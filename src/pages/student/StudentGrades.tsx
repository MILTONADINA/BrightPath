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
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  if (!studentData) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Grades & Progress"
          description="View your released grades and track progress"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Grades & Progress"
        description="View your released grades and track progress"
      />

      {/* Term Selector */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">Select Term:</span>
            <Select value={selectedTermId} onValueChange={setSelectedTermId}>
              <SelectTrigger className="w-[200px]">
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
          </div>
        </CardContent>
      </Card>

      {/* Overall Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overall Average</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{overallStats.average}%</div>
            <Progress value={overallStats.average} className="mt-2 h-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overall Grade</CardTitle>
            <EmojiEventsIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{overallStats.grade}</div>
            <p className="text-sm text-muted-foreground mt-1">
              Based on {subjectPerformance.length} subjects
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Grades</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{overallStats.totalGrades}</div>
            <p className="text-sm text-muted-foreground mt-1">
              Released assessments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Subject Performance */}
      {subjectPerformance.length > 0 ? (
        <div className="space-y-4">
          {subjectPerformance.map((subject) => (
            <Card key={subject.subjectId}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <MenuBookIcon className="h-5 w-5" />
                      {subject.subjectName} ({subject.subjectCode})
                    </CardTitle>
                    <CardDescription>
                      Average: {subject.average}% • Grade: {subject.letterGrade}
                    </CardDescription>
                  </div>
                  <Badge variant={subject.average >= 50 ? "default" : "destructive"}>
                    {subject.letterGrade}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {subject.grades.map((grade) => {
                    const percentage = grade.assessments?.max_marks
                      ? (Number(grade.marks_obtained) / Number(grade.assessments.max_marks)) * 100
                      : 0;
                    const isPass = percentage >= 50;

                    return (
                      <div
                        key={grade.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{grade.assessments?.name}</p>
                            <Badge variant="outline" className="text-xs">
                              {grade.assessments?.type}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <CalendarTodayIcon className="h-3 w-3" />
                            {grade.assessments?.due_date &&
                              format(new Date(grade.assessments.due_date), "MMM d, yyyy")}
                            {grade.assessments?.terms?.name && (
                              <span>• {grade.assessments.terms.name}</span>
                            )}
                          </div>
                          {grade.remarks && (
                            <p className="text-sm text-muted-foreground italic">
                              "{grade.remarks}"
                            </p>
                          )}
                        </div>
                        <div className="text-right space-y-1">
                          <div className="text-xl font-bold">
                            {grade.marks_obtained}/{grade.assessments?.max_marks || 100}
                          </div>
                          <Badge
                            variant={isPass ? "default" : "destructive"}
                            className="text-xs"
                          >
                            {grade.grade} ({Math.round(percentage)}%)
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <Progress value={subject.average} className="mt-4 h-2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground mb-2">No grades available yet</p>
            <p className="text-sm text-muted-foreground">
              Grades will appear here once they are released by your teachers.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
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
