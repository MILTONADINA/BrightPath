import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { useStudentGrades } from "@/hooks/useGrades";
import { format } from "date-fns";

const ChildGrades = () => {
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  // Get parent's children
  const { data: childrenData, isLoading: childrenLoading } = useChildrenForParent(profile?.id || "");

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

  // Get selected child's grades
  const { data: grades, isLoading: gradesLoading } = useStudentGrades(selectedChildId || "");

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
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">My Child's Grades</h1>
          <p className="text-muted-foreground">
            View released grades and progress reports
          </p>
        </div>
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No children found. Please contact the school administrator to link your child's account.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">My Child's Grades</h1>
        <p className="text-muted-foreground">
          View released grades and progress reports
        </p>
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
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            Please select a child to view their grades.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Student</CardTitle>
                <EmojiEventsIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{selectedChild?.name}</div>
                <p className="text-xs text-muted-foreground">
                  {selectedChild?.class} • {selectedChild?.admissionNumber}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average Score</CardTitle>
                <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{averageScore}%</div>
                <p className="text-xs text-muted-foreground">
                  Based on {totalGrades} released grades
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Assessments</CardTitle>
                <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalGrades}</div>
                <p className="text-xs text-muted-foreground">
                  Released to parents
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Grades by Term */}
          {gradesLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : totalGrades === 0 ? (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                No grades have been released yet. Check back after the next assessment period.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-6">
              {Object.entries(gradesByTerm).map(([termName, termGrades]) => (
                <Card key={termName}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <DescriptionIcon className="h-5 w-5" />
                      {termName}
                    </CardTitle>
                    <CardDescription>{termGrades.length} assessments</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {termGrades.map((grade) => {
                        const score = Number(grade.marks_obtained || 0);
                        const total = Number(grade.assessments?.max_marks || 100);
                        const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
                        const gradeDisplay = grade.grade || calculateGrade(percentage);

                        return (
                          <div
                            key={grade.id}
                            className="flex items-center justify-between p-4 border rounded-lg"
                          >
                            <div className="space-y-1">
                              <h4 className="font-medium">{grade.assessments?.name}</h4>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <span>{grade.subjects?.name}</span>
                                <span>•</span>
                                <span>{grade.assessments?.type}</span>
                                {grade.assessments?.due_date && (
                                  <>
                                    <span>•</span>
                                    <span>{format(new Date(grade.assessments.due_date), "MMM d, yyyy")}</span>
                                  </>
                                )}
                              </div>
                              {grade.remarks && (
                                <p className="text-sm text-muted-foreground italic">
                                  "{grade.remarks}"
                                </p>
                              )}
                            </div>
                            <div className="text-right space-y-1">
                              <div className="text-2xl font-bold">
                                {score}/{total}
                              </div>
                              <Badge variant={percentage >= 70 ? "default" : percentage >= 50 ? "secondary" : "destructive"}>
                                {gradeDisplay} ({percentage}%)
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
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

export default ChildGrades;
