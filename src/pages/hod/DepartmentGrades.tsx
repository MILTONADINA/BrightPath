import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useHODDepartment } from "@/hooks/useHODDepartment";
import { toast } from "sonner";
import { format } from "date-fns";

const DepartmentGrades = () => {
  const { profile } = useAuth();
  const { data: department, isLoading: deptLoading } = useHODDepartment();
  const queryClient = useQueryClient();
  const [selectedGrades, setSelectedGrades] = useState<Set<string>>(new Set());

  // Get pending grades for department courses
  const { data: pendingGrades, isLoading: gradesLoading } = useQuery({
    queryKey: ["department-pending-grades", department?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!department?.id || !profile?.tenant_id) return [];

      // Get department courses
      const { data: courses } = await supabase
        .from("courses")
        .select("id")
        .eq("department", department.name)
        .eq("tenant_id", profile.tenant_id);

      if (!courses || courses.length === 0) return [];

      // Get assessments for these courses
      const { data: assessments } = await supabase
        .from("assessments")
        .select("id")
        .in("course_id", courses.map(c => c.id))
        .eq("tenant_id", profile.tenant_id);

      if (!assessments || assessments.length === 0) return [];

      // Get grades pending HOD verification (submitted by teacher)
      const { data, error } = await supabase
        .from("grades")
        .select(`
          id,
          score,
          grade,
          remarks,
          workflow_status,
          submitted_at,
          verified_at,
          students(
            admission_number,
            profiles(full_name)
          ),
          assessments(
            id,
            name,
            assessment_type,
            total_marks,
            date,
            workflow_status,
            courses(name, code)
          )
        `)
        .in("assessment_id", assessments.map(a => a.id))
        .eq("tenant_id", profile.tenant_id)
        .in("workflow_status", ["submitted", "teacher_verified"])
        .order("submitted_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!department?.id && !!profile?.tenant_id,
  });

  // Verify grades mutation
  const verifyMutation = useMutation({
    mutationFn: async (gradeIds: string[]) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile not found");
      }

      // Update grades to hod_verified status
      const { error } = await supabase
        .from("grades")
        .update({
          workflow_status: "hod_verified",
          verified_at: new Date().toISOString(),
          verified_by: profile.id,
        })
        .in("id", gradeIds)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      return gradeIds.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["department-pending-grades"] });
      toast.success(`${count} grade(s) verified successfully`);
      setSelectedGrades(new Set());
    },
    onError: (error: Error) => {
      toast.error(`Verification failed: ${error.message}`);
    },
  });

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedGrades(new Set(pendingGrades?.map(g => g.id) || []));
    } else {
      setSelectedGrades(new Set());
    }
  };

  const handleSelectGrade = (gradeId: string, checked: boolean) => {
    const newSelection = new Set(selectedGrades);
    if (checked) {
      newSelection.add(gradeId);
    } else {
      newSelection.delete(gradeId);
    }
    setSelectedGrades(newSelection);
  };

  const handleVerifySelected = () => {
    if (selectedGrades.size === 0) {
      toast.error("Please select at least one grade to verify");
      return;
    }
    verifyMutation.mutate(Array.from(selectedGrades));
  };

  // Interfaces for grade data structures
  interface GradeAssessment {
    id: string;
    name?: string | null;
    total_marks?: number | null;
  }

  interface GradeData {
    assessments?: GradeAssessment | null;
    [key: string]: unknown;
  }

  // Group grades by assessment
  const gradesByAssessment = pendingGrades?.reduce((acc, grade: GradeData) => {
    const assessmentId = grade.assessments?.id || "unknown";
    if (!acc[assessmentId]) {
      acc[assessmentId] = {
        assessment: grade.assessments,
        grades: [],
      };
    }
    acc[assessmentId].grades.push(grade);
    return acc;
  }, {} as Record<string, { assessment: GradeAssessment | null | undefined; grades: GradeData[] }>);

  if (deptLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!department) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Department Grades</h1>
          <p className="text-muted-foreground">
            Verify grades for department subjects
          </p>
        </div>
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No department assigned. Please contact the administrator to assign you to a department.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Department Grades</h1>
          <p className="text-muted-foreground">
            {department.name} - Verify grades and track quality
          </p>
        </div>
        <Button
          onClick={handleVerifySelected}
          disabled={selectedGrades.size === 0 || verifyMutation.isPending}
        >
          <CheckCircleIcon className="mr-2 h-4 w-4" />
          Verify Selected ({selectedGrades.size})
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Verification</CardTitle>
            <ErrorIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingGrades?.length || 0}</div>
            <p className="text-xs text-muted-foreground">
              Awaiting HOD review
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Selected</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{selectedGrades.size}</div>
            <p className="text-xs text-muted-foreground">
              Ready to verify
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Assessments</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Object.keys(gradesByAssessment || {}).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Unique assessments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Grades */}
      {gradesLoading ? (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </CardContent>
        </Card>
      ) : !pendingGrades || pendingGrades.length === 0 ? (
        <Alert>
          <CheckCircleIcon className="h-4 w-4" />
          <AlertDescription>
            No grades pending verification. All department grades are up to date!
          </AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-6">
          {Object.entries(gradesByAssessment || {}).map(([assessmentId, { assessment, grades }]) => (
            <Card key={assessmentId}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <DescriptionIcon className="h-5 w-5" />
                      {assessment?.name || "Unknown Assessment"}
                    </CardTitle>
                    <CardDescription>
                      {assessment?.courses?.code} - {assessment?.courses?.name}
                      {assessment?.date && ` • ${format(new Date(assessment.date), "MMM d, yyyy")}`}
                      <Badge variant="outline" className="ml-2">
                        {assessment?.assessment_type}
                      </Badge>
                    </CardDescription>
                  </div>
                  <Badge variant="secondary">
                    {grades.length} grade{grades.length !== 1 ? "s" : ""}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={grades.every((g: GradeData) => selectedGrades.has(g.id as string))}
                          onCheckedChange={(checked) => {
                            grades.forEach((g: GradeData) => handleSelectGrade(g.id as string, checked as boolean));
                          }}
                        />
                      </TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Admission #</TableHead>
                      <TableHead className="text-right">Score</TableHead>
                      <TableHead>Grade</TableHead>
                      <TableHead>Remarks</TableHead>
                      <TableHead>Submitted</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {grades.map((grade: GradeData) => {
                      const score = Number(grade.score || 0);
                      const total = Number(assessment?.total_marks || 100);
                      const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

                      return (
                        <TableRow key={grade.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedGrades.has(grade.id)}
                              onCheckedChange={(checked) => handleSelectGrade(grade.id, checked as boolean)}
                            />
                          </TableCell>
                          <TableCell className="font-medium">
                            {grade.students?.profiles?.full_name || "Unknown"}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {grade.students?.admission_number || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="space-y-1">
                              <div className="font-bold">{score}/{total}</div>
                              <div className="text-xs text-muted-foreground">{percentage}%</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={percentage >= 70 ? "default" : percentage >= 50 ? "secondary" : "destructive"}>
                              {grade.grade || "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-xs truncate">
                            {grade.remarks || "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {grade.submitted_at
                              ? format(new Date(grade.submitted_at), "MMM d, HH:mm")
                              : "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default DepartmentGrades;
