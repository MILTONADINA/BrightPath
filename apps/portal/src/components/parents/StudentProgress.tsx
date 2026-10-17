import { useQuery } from "@tanstack/react-query";
import DownloadIcon from "@mui/icons-material/Download";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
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
import { fetchStudentSubjectPerformance } from "@/lib/api/parent";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";

interface StudentProgressProps {
  studentId: string;
}

export function StudentProgress({ studentId }: StudentProgressProps) {
  const { data: studentStats, isLoading: statsLoading } = useStudentStats(studentId);

  const { data: subjectPerformance, isLoading: performanceLoading } = useQuery({
    queryKey: ["student-subject-performance", studentId],
    queryFn: () => fetchStudentSubjectPerformance(studentId),
    enabled: !!studentId,
  });

  const overallAverage = studentStats?.averagePercentage || (subjectPerformance?.reduce((sum, s) => sum + s.average, 0) || 0) / (subjectPerformance?.length || 1);
  const overallGrade = overallAverage >= 80 ? "A" : overallAverage >= 70 ? "B" : overallAverage >= 60 ? "C" : "D";
  const classPosition = studentStats?.classComparison?.position;
  const totalStudents = studentStats?.classComparison?.totalStudents;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {studentId && (
        <>
          {/* Overall Performance */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                Overall Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>{overallAverage.toFixed(1)}%</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Average Score</Box>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>{overallGrade}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Overall Grade</Box>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'warning.main' }}>
                    {classPosition && totalStudents ? `${classPosition}/${totalStudents}` : "N/A"}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class Position</Box>
                </Box>
              </Box>
              <Box sx={{ mt: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mb: 1 }}>
                  <span>Progress</span>
                  <span>{overallAverage.toFixed(1)}%</span>
                </Box>
                <Progress value={overallAverage} sx={{ height: 8 }} />
              </Box>
            </CardContent>
          </Card>

          {/* Subject Performance */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <EmojiEventsIcon sx={{ height: 20, width: 20 }} />
                  Subject Performance
                </Box>
                {/* No subject-performance export endpoint is wired yet; disable
                    so the control isn't shown as a live (but no-op) action. */}
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  title="Report download is coming soon"
                >
                  <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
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
                        <Skeleton sx={{ height: 32, width: '100%' }} />
                      </TableCell>
                    </TableRow>
                  ) : subjectPerformance && subjectPerformance.length > 0 ? (
                    subjectPerformance.map((subject) => (
                    <TableRow key={subject.subject}>
                      <TableCell sx={{ fontWeight: 500 }}>{subject.subject}</TableCell>
                      <TableCell>
                        {subject.term1 !== null ? (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <span>{subject.term1}%</span>
                            <Progress value={subject.term1} sx={{ width: 64, height: 8 }} />
                          </Box>
                        ) : (
                          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>N/A</Box>
                        )}
                      </TableCell>
                      <TableCell>
                        {subject.term2 !== null ? (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <span>{subject.term2}%</span>
                            <Progress value={subject.term2} sx={{ width: 64, height: 8 }} />
                          </Box>
                        ) : (
                          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>N/A</Box>
                        )}
                      </TableCell>
                      <TableCell>
                        {subject.term3 !== null ? (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <span>{subject.term3}%</span>
                            <Progress value={subject.term3} sx={{ width: 64, height: 8 }} />
                          </Box>
                        ) : (
                          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>N/A</Box>
                        )}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="span" sx={{ fontWeight: 500 }}>{subject.average}%</Box>
                          <Progress value={subject.average} sx={{ width: 64, height: 8 }} />
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Badge variant={subject.grade === "A" ? "default" : subject.grade === "B" ? "secondary" : "outline"}>
                          {subject.grade}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          N/A
                        </Box>
                      </TableCell>
                    </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} sx={{ textAlign: 'center', color: 'text.secondary' }}>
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
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {statsLoading ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {['s1', 's2', 's3'].map((id) => (
                      <Skeleton key={id} sx={{ height: 64, width: '100%' }} />
                    ))}
                  </Box>
                ) : studentStats?.recentAssessments && studentStats.recentAssessments.length > 0 ? (
                  studentStats.recentAssessments.slice(0, 5).map((assessment) => (
                    <Box key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {formatDbDate(assessment.date, "P")} • {assessment.courseName}
                        </Box>
                      </div>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{assessment.score}/{assessment.totalMarks}</Box>
                        <Badge variant={assessment.grade === "A" ? "default" : "secondary"}>
                          {assessment.grade}
                        </Badge>
                      </Box>
                    </Box>
                  ))
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <MenuBookIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <p>No recent assessments found</p>
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
