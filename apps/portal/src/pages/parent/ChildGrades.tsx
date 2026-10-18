import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { fetchStudentGrades } from "@/lib/api/grades";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

const ChildGrades = () => {
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  // Get parent's children
  const { data: childrenData, isLoading: childrenLoading, error: childrenError, refetch: refetchChildren } = useChildrenForParent(profile?.id || "");

  // Transform children data
  type StudentWithProfile = {
    id: string;
    admission_number?: string | null;
    profiles?: {
      id?: string;
      full_name?: string | null;
    } | null;
    enrollments?: Array<{
      id?: string;
      class_id?: string | null;
      classes?: {
        name?: string | null;
      } | null;
    }> | null;
  };

  const children = childrenData?.map((s: StudentWithProfile) => ({
    id: s.id,
    name: s.profiles?.full_name || "Unknown",
    admissionNumber: s.admission_number || "",
    class: s.enrollments?.[0]?.classes?.name || "Not assigned",
    profileId: s.profiles?.id || "",
  })) || [];

  // Auto-select first child if only one and nothing selected
  if (children.length === 1 && !selectedChildId) {
    setSelectedChildId(children[0].id);
  }

  // Get selected child's grades across ALL terms (grouped client-side by
  // gradesByTerm). Fire without a termId — the shared term-scoped
  // useStudentGrades gate would keep this query permanently disabled here.
  const { data: grades, isLoading: gradesLoading, error: gradesError, refetch: refetchGrades } = useQuery({
    queryKey: ["child-grades", selectedChildId],
    queryFn: () => fetchStudentGrades(selectedChildId),
    enabled: !!selectedChildId,
  });

  const selectedChild = children.find(c => c.id === selectedChildId);

  // Calculate statistics - filter for published assessments
  const releaseGrades = grades?.filter(g => g.assessments?.is_published === true) || [];
  const totalGrades = releaseGrades.length;

  let averageScore = 0;
  if (totalGrades > 0) {
    const totalScore = releaseGrades.reduce((sum, g) => sum + Number(g.marks_obtained || 0), 0);
    const totalPossible = releaseGrades.reduce((sum, g) => sum + Number(g.assessments?.max_marks || 100), 0);
    averageScore = totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100 * 10) / 10 : 0;
  }

  // Group grades by term
  const gradesByTerm = releaseGrades.reduce((acc, grade) => {
    const termName = grade.assessments?.terms?.name || "Unknown Term";
    if (!acc[termName]) {
      acc[termName] = [];
    }
    acc[termName].push(grade);
    return acc;
  }, {} as Record<string, typeof releaseGrades>);

  if (childrenLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  // INV-TRUTH-001: `children` is `childrenData?.map(...) || []`, so a rejected
  // GET /parents/:id/children (5xx, or the live untoasted 403 from
  // parents.controller.ts) collapsed to length 0 and told a parent their child is
  // not linked. Only a SUCCESSFUL empty read may print that copy.
  if (childrenError) {
    return <ErrorState error={childrenError} retry={() => void refetchChildren()} />;
  }

  if (children.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Child's Grades</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View released grades and progress reports
          </Box>
        </div>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No children found. Please contact the school administrator to link your child's account.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Child's Grades</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          View released grades and progress reports
        </Box>
      </div>

      {/* Child Selector (if multiple children) */}
      {children.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.name} ({child.class})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {!selectedChildId ? (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Please select a child to view their grades.
          </AlertDescription>
        </Alert>
      ) : gradesError ? (
        // Covers the summary tiles too: "Average Score 0%" is a measurement (INV-TRUTH-001).
        <ErrorState error={gradesError} retry={() => void refetchGrades()} />
      ) : (
        <>
          {/* Summary Cards */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Student</CardTitle>
                <EmojiEventsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{selectedChild?.name}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {selectedChild?.class} • {selectedChild?.admissionNumber}
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Average Score</CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{averageScore}%</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Based on {totalGrades} released grades
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assessments</CardTitle>
                <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalGrades}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Released to parents
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Grades by Term */}
          {gradesLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Skeleton sx={{ height: 128, width: '100%' }} />
              <Skeleton sx={{ height: 128, width: '100%' }} />
            </Box>
          ) : totalGrades === 0 ? (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No grades have been released yet. Check back after the next assessment period.
              </AlertDescription>
            </Alert>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {Object.entries(gradesByTerm).map(([termName, termGrades]) => (
                <Card key={termName}>
                  <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <DescriptionIcon sx={{ height: 20, width: 20 }} />
                      {termName}
                    </CardTitle>
                    <CardDescription>{termGrades.length} assessments</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {termGrades.map((grade) => {
                        const score = Number(grade.marks_obtained || 0);
                        const total = Number(grade.assessments?.max_marks || 100);
                        const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
                        // The school's stored letter, or NOTHING. `grade.grade`
                        // is not a column on any version of the grades table
                        // (it is `letter_grade`, VARCHAR(5)), so the `||` never
                        // short-circuited and every mark a parent saw carried a
                        // letter from a 12-band ladder no school configured —
                        // contradicting the same assessment on the student's own
                        // page and on the report card. A parent cannot read the
                        // tenant scale (GET /grades/grading/scale admits only
                        // admin/school_admin/principal/teacher/hod), so the page
                        // must never invent one: show the percentage alone.
                        const gradeDisplay = grade.letter_grade ?? null;

                        return (
                          <Box
                            key={grade.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <Box component="h4" sx={{ fontWeight: 500 }}>{grade.assessments?.name}</Box>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                                <span>{grade.subjects?.name}</span>
                                <span>•</span>
                                <span>{grade.assessments?.type}</span>
                                {grade.assessments?.due_date && (
                                  <>
                                    <span>•</span>
                                    <span>{formatDbDate(grade.assessments.due_date, "MMM d, yyyy")}</span>
                                  </>
                                )}
                              </Box>
                              {grade.remarks && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontStyle: 'italic' }}>
                                  "{grade.remarks}"
                                </Box>
                              )}
                            </Box>
                            <Box sx={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                                {score}/{total}
                              </Box>
                              <Badge variant={percentage >= 70 ? "default" : percentage >= 50 ? "secondary" : "destructive"}>
                                {gradeDisplay ? `${gradeDisplay} (${percentage}%)` : `${percentage}%`}
                              </Badge>
                            </Box>
                          </Box>
                        );
                      })}
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </>
      )}
    </Box>
  );
};


export default ChildGrades;
