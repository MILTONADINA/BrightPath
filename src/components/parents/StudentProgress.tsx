import { useQuery } from "@tanstack/react-query";
import DownloadIcon from "@mui/icons-material/Download";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStudentStats } from "@/hooks/useStudentStats";
import { Skeleton } from "@/components/ui/skeleton";

interface StudentProgressProps {
  studentId: string;
}

export function StudentProgress({ studentId }: StudentProgressProps) {
  const { data: studentStats, isLoading: statsLoading } = useStudentStats(studentId);

  // Calculate term-based performance by subject
  const { data: subjectPerformance, isLoading: performanceLoading } = useQuery({
    queryKey: ["student-subject-performance", studentId],
    queryFn: async () => {
      // Get all terms
      const { data: terms } = await supabase
        .from("terms")
        .select("id, name")
        .order("start_date", { ascending: true });

      if (!terms || terms.length === 0) return [];

      // Get all grades with assessments and courses
      const { data: allGrades } = await supabase
        .from("grades")
        .select(`
          id,
          score,
          assessments!inner(
            id,
            term_id,
            total_marks,
            courses!inner(
              id,
              name,
              code
            )
          )
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: true });

      if (!allGrades || allGrades.length === 0) return [];

      // Group by course and term
      const courseMap = new Map<string, {
        code: string;
        name: string;
        termScores: Record<string, { total: number; possible: number; count: number }>;
      }>();

      allGrades.forEach((grade) => {
        const courseId = grade.assessments?.courses?.id;
        const courseName = grade.assessments?.courses?.name || "Unknown";
        const courseCode = grade.assessments?.courses?.code || "UNK";
        const termId = grade.assessments?.term_id;
        const score = Number(grade.score || 0);
        const possible = Number(grade.assessments?.total_marks || 100);

        if (!courseId || !termId) return;

        if (!courseMap.has(courseId)) {
          courseMap.set(courseId, {
            code: courseCode,
            name: courseName,
            termScores: {},
          });
        }

        const course = courseMap.get(courseId)!;
        if (!course.termScores[termId]) {
          course.termScores[termId] = { total: 0, possible: 0, count: 0 };
        }

        course.termScores[termId].total += score;
        course.termScores[termId].possible += possible;
        course.termScores[termId].count += 1;
      });

      // Convert to array format
      return Array.from(courseMap.values()).map((course) => {
        const termScores = terms.map((term) => {
          const termData = course.termScores[term.id];
          if (!termData || termData.count === 0) return null;
          return Math.round((termData.total / termData.possible) * 100);
        }).filter((score): score is number => score !== null);

        const average = termScores.length > 0
          ? Math.round(termScores.reduce((sum, s) => sum + s, 0) / termScores.length)
          : 0;

        const grade = average >= 80 ? "A" : average >= 70 ? "B+" : average >= 60 ? "B" : average >= 50 ? "C+" : average >= 40 ? "C" : "D";

        return {
          subject: course.name,
          term1: termScores[0] || null,
          term2: termScores[1] || null,
          term3: termScores[2] || null,
          average,
          grade,
          position: 0, // Would need class comparison to calculate
        };
      });
    },
    enabled: !!studentId,
  });

  // Calculate overall stats
  const overallAverage = studentStats?.averagePercentage || (subjectPerformance?.reduce((sum, s) => sum + s.average, 0) || 0) / (subjectPerformance?.length || 1);
  const overallGrade = overallAverage >= 80 ? "A" : overallAverage >= 70 ? "B" : overallAverage >= 60 ? "C" : "D";
  const classPosition = studentStats?.classComparison?.position;
  const totalStudents = studentStats?.classComparison?.totalStudents;

  return (
    <div className="space-y-6">
      {studentId && (
        <>
          {/* Overall Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                Overall Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="text-center">
                  <div className="text-3xl font-bold text-primary">{overallAverage.toFixed(1)}%</div>
                  <p className="text-sm text-muted-foreground">Average Score</p>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-success">{overallGrade}</div>
                  <p className="text-sm text-muted-foreground">Overall Grade</p>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-warning">
                    {classPosition && totalStudents ? `${classPosition}/${totalStudents}` : "N/A"}
                  </div>
                  <p className="text-sm text-muted-foreground">Class Position</p>
                </div>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-sm mb-2">
                  <span>Progress</span>
                  <span>{overallAverage.toFixed(1)}%</span>
                </div>
                <Progress value={overallAverage} className="h-2" />
              </div>
            </CardContent>
          </Card>

          {/* Subject Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <EmojiEventsIcon className="h-5 w-5" />
                  Subject Performance
                </span>
                <Button variant="outline" size="sm">
                  <DownloadIcon className="h-4 w-4 mr-2" />
                  Download Report
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Term 1</TableHead>
                    <TableHead>Term 2</TableHead>
                    <TableHead>Term 3</TableHead>
                    <TableHead>Average</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Position</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {performanceLoading ? (
                    <TableRow>
                      <TableCell colSpan={7}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ) : subjectPerformance && subjectPerformance.length > 0 ? (
                    subjectPerformance.map((subject) => (
                    <TableRow key={subject.subject}>
                      <TableCell className="font-medium">{subject.subject}</TableCell>
                      <TableCell>
                        {subject.term1 !== null ? (
                          <div className="flex items-center gap-2">
                            <span>{subject.term1}%</span>
                            <Progress value={subject.term1} className="w-16 h-2" />
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">N/A</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {subject.term2 !== null ? (
                          <div className="flex items-center gap-2">
                            <span>{subject.term2}%</span>
                            <Progress value={subject.term2} className="w-16 h-2" />
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">N/A</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {subject.term3 !== null ? (
                          <div className="flex items-center gap-2">
                            <span>{subject.term3}%</span>
                            <Progress value={subject.term3} className="w-16 h-2" />
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">N/A</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{subject.average}%</span>
                          <Progress value={subject.average} className="w-16 h-2" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={subject.grade === "A" ? "default" : subject.grade === "B" ? "secondary" : "outline"}>
                          {subject.grade}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          N/A
                        </span>
                      </TableCell>
                    </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        No grade data available
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Recent Assessments */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Assessments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {statsLoading ? (
                  <div className="space-y-2">
                    {['s1', 's2', 's3'].map((id) => (
                      <Skeleton key={id} className="h-16 w-full" />
                    ))}
                  </div>
                ) : studentStats?.recentAssessments && studentStats.recentAssessments.length > 0 ? (
                  studentStats.recentAssessments.slice(0, 5).map((assessment) => (
                    <div key={assessment.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <p className="font-medium">{assessment.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(assessment.date).toLocaleDateString()} • {assessment.courseName}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{assessment.score}/{assessment.totalMarks}</p>
                        <Badge variant={assessment.grade === "A" ? "default" : "secondary"}>
                          {assessment.grade}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <MenuBookIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>No recent assessments found</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
