import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchDepartmentPendingGrades, fetchHodCapabilities, verifyGrades as verifyGradesApi } from "@/lib/api/hod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useHODDepartment } from "@/hooks/useHODDepartment";
import { toast } from "sonner";
import { format } from "date-fns";
import { DepartmentGradesSummaryCards } from "./DepartmentGradesSummaryCards";
import Box from "@mui/material/Box";

const DepartmentGrades = () => {
  const { profile } = useAuth();
  const { data: department, isLoading: deptLoading, error: deptError, refetch: refetchDepartment } = useHODDepartment();
  const queryClient = useQueryClient();
  const [selectedGrades, setSelectedGrades] = useState<Set<string>>(new Set());
  // Verify follows GET /hod/capabilities (a BP-GRADE-APPROVE-001 grant in this
  // department's school), never headship or a role label (feature 13 FR-002).
  const { data: hodCaps, isLoading: capsLoading } = useQuery({ queryKey: ["hod-capabilities"], queryFn: fetchHodCapabilities, staleTime: 60_000, retry: false });
  const canVerify = !!department?.id && !!hodCaps?.verifyGrades && hodCaps.departmentIds.includes(department.id);

  // Get pending grades for department courses
  const { data: pendingGrades, isLoading: gradesLoading, error: gradesError, refetch: refetchGrades } = useQuery({
    queryKey: ["department-pending-grades", department?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!department?.id || !profile?.tenant_id) return [];

      return fetchDepartmentPendingGrades(department.id);
    },
    enabled: canVerify && !!profile?.tenant_id,
  });

  // Verify grades mutation
  const verifyMutation = useMutation({
    mutationFn: async (gradeIds: string[]) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile not found");
      }
      return verifyGradesApi(gradeIds);
    },
    onSuccess: (count) => {
      void queryClient.invalidateQueries({ queryKey: ["department-pending-grades"] });
      toast.success(`${count} grade(s) verified successfully`);
      setSelectedGrades(new Set());
    },
    onError: (error: Error) => {
      toast.error(`Verification failed: ${error.message}`);
    },
  });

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

  // The pending-grades endpoint returns raw `grades` rows (all scalar columns)
  // with only `students` + `subjects` included — no `assessments` relation.
  // Type the extra scalars the endpoint actually sends so reads stay honest.
  interface GradeRow {
    id: string;
    assessment_id?: string | null;
    marks_obtained?: number | null;
    max_marks?: number | null;
    percentage?: number | null;
    letter_grade?: string | null;
    remarks?: string | null;
    entered_at?: string | null;
    students?: { admission_number?: string; profiles?: { full_name?: string } };
    subjects?: { name?: string; code?: string };
  }

  type GradeSubject = GradeRow["subjects"];

  // Group grades by assessment_id; carry the subject for the card header since
  // the endpoint returns the subject (name/code) but not the assessment.
  const gradesByAssessment = (pendingGrades as GradeRow[] | undefined)?.reduce(
    (acc, grade) => {
      const assessmentId = grade.assessment_id || "unknown";
      if (!acc[assessmentId]) {
        acc[assessmentId] = { subject: grade.subjects, grades: [] };
      }
      acc[assessmentId].grades.push(grade);
      return acc;
    },
    {} as Record<string, { subject: GradeSubject; grades: GradeRow[] }>,
  );

  if (deptLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  // INV-TRUTH-001 / INV-VERIFY-013: a failed GET /hod/department is not an
  // unassigned HOD. Must precede the `!department` copy below, which otherwise
  // renders "No department assigned" for every outage, to an assigned HOD.
  if (deptError) {
    return <ErrorState error={deptError} retry={() => { void refetchDepartment(); }} />;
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
        {canVerify && (
          <Button
            onClick={handleVerifySelected}
            disabled={selectedGrades.size === 0 || verifyMutation.isPending}
          >
            <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Verify Selected ({selectedGrades.size})
          </Button>
        )}
      </Box>

      {/* Summary Cards — suppressed on a failed read (INV-TRUTH-001): a zero
          pending count is a claim about the department, not a rendered outage. */}
      {canVerify && !gradesError && <DepartmentGradesSummaryCards
        pendingCount={pendingGrades?.length || 0}
        selectedCount={selectedGrades.size}
        assessmentCount={Object.keys(gradesByAssessment || {}).length}
      />}

      {/* Pending Grades */}
      {gradesLoading || capsLoading ? (
        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
            </Box>
          </CardContent>
        </Card>
      ) : !canVerify ? (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>You do not hold grade approval for this department's school, so there is nothing for you to verify here.</AlertDescription>
        </Alert>
      ) : gradesError ? (
        // INV-TRUTH-001: a rejected pending-grades read must not render the
        // all-clear alert below — "All department grades are up to date!" is a
        // sign-off, and an outage is not evidence that nothing is pending.
        <ErrorState error={gradesError} retry={() => { void refetchGrades(); }} />
      ) : !pendingGrades || pendingGrades.length === 0 ? (
        <Alert>
          <CheckCircleIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No grades pending verification. All department grades are up to date!
          </AlertDescription>
        </Alert>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {Object.entries(gradesByAssessment || {}).map(([assessmentId, { subject, grades }]) => (
            <Card key={assessmentId}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <DescriptionIcon sx={{ height: 20, width: 20 }} />
                      {subject?.name || "Pending Grades"}
                    </CardTitle>
                    {subject?.code && (
                      <CardDescription>{subject.code}</CardDescription>
                    )}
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
                          checked={grades.every((g) => selectedGrades.has(g.id))}
                          onCheckedChange={(checked) => {
                            grades.forEach((g) => handleSelectGrade(g.id, checked as boolean));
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
                    {grades.map((grade) => {
                      const score = Number(grade.marks_obtained || 0);
                      const total = Number(grade.max_marks || 100);
                      const percentage = grade.percentage != null
                        ? Math.round(Number(grade.percentage))
                        : total > 0 ? Math.round((score / total) * 100) : 0;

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
                              {grade.letter_grade || "—"}
                            </Badge>
                          </TableCell>
                          <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {grade.remarks || "—"}
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {grade.entered_at
                              ? format(new Date(grade.entered_at), "MMM d, HH:mm")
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
