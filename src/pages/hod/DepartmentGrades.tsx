import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchDepartmentPendingGrades, verifyGrades as verifyGradesApi } from "@/lib/api/hod";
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
import Box from "@mui/material/Box";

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

      return fetchDepartmentPendingGrades(department.id);
    },
    enabled: !!department?.id && !!profile?.tenant_id,
  });

  // Verify grades mutation
  const verifyMutation = useMutation({
    mutationFn: async (gradeIds: string[]) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile not found");
      }

      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile not found");
      }
      return verifyGradesApi(gradeIds);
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  if (!department) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Grades</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Verify grades for department subjects
          </Box>
        </div>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No department assigned. Please contact the administrator to assign you to a department.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Grades</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {department.name} - Verify grades and track quality
          </Box>
        </div>
        <Button
          onClick={handleVerifySelected}
          disabled={selectedGrades.size === 0 || verifyMutation.isPending}
        >
          <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Verify Selected ({selectedGrades.size})
        </Button>
      </Box>

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Verification</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pendingGrades?.length || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Awaiting HOD review
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Selected</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{selectedGrades.size}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Ready to verify
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessments</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {Object.keys(gradesByAssessment || {}).length}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Unique assessments
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Pending Grades */}
      {gradesLoading ? (
        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
            </Box>
          </CardContent>
        </Card>
      ) : !pendingGrades || pendingGrades.length === 0 ? (
        <Alert>
          <CheckCircleIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No grades pending verification. All department grades are up to date!
          </AlertDescription>
        </Alert>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {Object.entries(gradesByAssessment || {}).map(([assessmentId, { assessment, grades }]) => (
            <Card key={assessmentId}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <DescriptionIcon sx={{ height: 20, width: 20 }} />
                      {assessment?.name || "Unknown Assessment"}
                    </CardTitle>
                    <CardDescription>
                      {assessment?.courses?.code} - {assessment?.courses?.name}
                      {assessment?.date && ` • ${format(new Date(assessment.date), "MMM d, yyyy")}`}
                      <Badge variant="outline" sx={{ ml: 1 }}>
                        {assessment?.assessment_type}
                      </Badge>
                    </CardDescription>
                  </div>
                  <Badge variant="secondary">
                    {grades.length} grade{grades.length !== 1 ? "s" : ""}
                  </Badge>
                </Box>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead sx={{ width: 48 }}>
                        <Checkbox
                          checked={grades.every((g: GradeData) => selectedGrades.has(g.id as string))}
                          onCheckedChange={(checked) => {
                            grades.forEach((g: GradeData) => handleSelectGrade(g.id as string, checked as boolean));
                          }}
                        />
                      </TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Admission #</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Score</TableHead>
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
                          <TableCell sx={{ fontWeight: 500 }}>
                            {grade.students?.profiles?.full_name || "Unknown"}
                          </TableCell>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                            {grade.students?.admission_number || "—"}
                          </TableCell>
                          <TableCell sx={{ textAlign: 'right' }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <Box sx={{ fontWeight: 700 }}>{score}/{total}</Box>
                              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{percentage}%</Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Badge variant={percentage >= 70 ? "default" : percentage >= 50 ? "secondary" : "destructive"}>
                              {grade.grade || "—"}
                            </Badge>
                          </TableCell>
                          <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {grade.remarks || "—"}
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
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
        </Box>
      )}
    </Box>
  );
};

export default DepartmentGrades;
