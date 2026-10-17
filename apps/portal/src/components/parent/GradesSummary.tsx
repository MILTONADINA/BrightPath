/**
 * Grades Summary and Subject Performance Display
 * Shows overall performance stats and per-subject grade breakdowns
 */

import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import ErrorIcon from "@mui/icons-material/Error";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";
import { type SubjectPerformance } from "./GradesSummary.helpers";
import { formatDbDate } from "@/lib/db-calendar-date";

interface GradesSummaryProps {
  subjectPerformance: SubjectPerformance[];
  isCurrent?: boolean;
}

export function GradesSummary({ subjectPerformance, isCurrent }: GradesSummaryProps) {
  if (subjectPerformance.length === 0) {
    return (
      <Card>
        <CardContent sx={{ py: 6, textAlign: 'center' }}>
          <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
          <Box component="p" sx={{ color: 'text.secondary', mb: 1 }}>
            No grades available
          </Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {isCurrent
              ? "Grades for this term have not been released yet."
              : "No grades were released for this term."}
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {subjectPerformance.map((subject) => (
        <Card key={subject.subjectCode}>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <MenuBookIcon sx={{ height: 20, width: 20 }} />
                  {subject.subjectName} ({subject.subjectCode})
                </CardTitle>
                <CardDescription>
                  {/* INV-CONTRACT-006: the school's band, or the average alone —
                      never a letter this portal invented. */}
                  Average: {subject.average.toFixed(1)}%
                  {subject.grade ? ` • Grade: ${subject.grade}` : ""}
                </CardDescription>
              </div>
              {subject.grade && (
                <Badge variant={subject.average >= 50 ? "default" : "destructive"}>
                  {subject.grade}
                </Badge>
              )}
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {subject.assessments.map((grade) => {
                const percentage = grade.assessments?.max_marks
                  ? (Number(grade.marks_obtained) / Number(grade.assessments.max_marks)) * 100
                  : 0;
                const isPass = percentage >= 50;

                return (
                  <Box
                    key={grade.id}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}
                  >
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>
                          {grade.assessments?.name}
                        </Box>
                        <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                          {grade.assessments?.type}
                        </Badge>
                        {grade.assessments?.is_published && (
                          <Badge variant="default" sx={{ fontSize: '0.75rem' }}>
                            <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            Published
                          </Badge>
                        )}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {grade.assessments?.due_date &&
                          formatDbDate(grade.assessments.due_date, "MMM d, yyyy")}
                      </Box>
                      {grade.remarks && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                          Remarks: {grade.remarks}
                        </Box>
                      )}
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>
                        {grade.marks_obtained} / {grade.assessments?.max_marks || 100}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {percentage.toFixed(1)}% • {grade.letter_grade}
                      </Box>
                      <Badge variant={isPass ? "default" : "destructive"} sx={{ mt: 0.5 }}>
                        {isPass ? "Pass" : "Fail"}
                      </Badge>
                    </Box>
                  </Box>
                );
              })}
            </Box>
            <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
              <Progress value={subject.average} sx={{ height: 8 }} />
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
