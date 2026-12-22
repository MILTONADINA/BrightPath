import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import { GradesOperationNotPublishedError } from "@/lib/api/grades/unpublished";
import { fetchGradesWithRelations, fetchEffectiveGradeScale } from "@/lib/api/grades";
import { letterFromScale } from "@/lib/grades/letter-from-scale";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/ErrorState";

interface GradesTableProps {
  searchQuery: string;
}

interface GradeWithDetails {
  id: string;
  created_at: string;
  score: number;
  remarks: string | null;
  student_id: string;
  assessment_id: string;
  students: {
    admission_number: string;
    profiles: {
      full_name: string | null;
    }[];
  } | null;
  assessments: {
    name: string;
    total_marks: number;
    courses: {
      name: string;
      code: string;
    } | null;
  } | null;
}

export default function GradesTable({ searchQuery }: GradesTableProps) {
  const navigate = useNavigate();

  const handleViewGrade = (assessmentId: string) => {
    void navigate(`/grades/assessment/${assessmentId}`); // navigate result is handled by the router
  };

  const handleEditGrade = (gradeId: string) => {
    toast.info("Opening grade editor...");
    void navigate(`/teacher/grade-entry?gradeId=${gradeId}`); // navigate result is handled by the router
  };

  const { data: grades, isLoading, error, refetch } = useQuery({
    queryKey: ["grades", searchQuery],
    queryFn: async () => {
      // Define the expected return type to avoid "Type instantiation is excessively deep" error

      const data = await fetchGradesWithRelations(searchQuery?.trim() || undefined);
      return data as unknown as GradeWithDetails[];
    },
    // A refusal made in the client cannot change on a second try.
    retry: false,
  });

  // INV-CONTRACT-006: the badge is the SCHOOL'S band label. This used to be a
  // private A>=80/B>=70/C>=60/D>=50/F ladder that no tenant configured and the
  // server stamps none of — the same table's rows carried one letter and the
  // student's own page another. With no scale (unset, or a failed read) the
  // percentage stands alone rather than a fabricated band.
  const { data: gradeBands } = useQuery({
    queryKey: ["effective-grade-scale"],
    queryFn: fetchEffectiveGradeScale,
    staleTime: 10 * 60 * 1000,
  });

  const getGradeBadge = (score: number, totalMarks: number) => {
    const percentage = totalMarks > 0 ? (score / totalMarks) * 100 : 0;
    const letter = letterFromScale(percentage, gradeBands);
    if (!letter) {
      return (
        <Box component="span" sx={{ color: 'text.secondary' }}>
          {percentage.toFixed(0)}%
        </Box>
      );
    }
    return (
      <Badge variant={percentage >= 50 ? "default" : "destructive"}>{letter}</Badge>
    );
  };

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading grades...</Box>;
  }
  // PG-90-2: no published operation serves this list.
  if (error instanceof GradesOperationNotPublishedError) {
    return (
      <Alert severity="info">
        <AlertTitle>This grades list is not available</AlertTitle>
        Grades for an assessment are on that assessment&apos;s own page.
      </Alert>
    );
  }
  if (error) {
    return <ErrorState error={error} title="Grades unavailable" retry={() => void refetch()} />;
  }

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table role="table" aria-label="Grades list">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Student</TableHead>
              <TableHead scope="col">Admission No.</TableHead>
              <TableHead scope="col">Assessment</TableHead>
              <TableHead scope="col">Course</TableHead>
              <TableHead scope="col">Score</TableHead>
              <TableHead scope="col">Grade</TableHead>
              <TableHead scope="col">Remarks</TableHead>
              <TableHead scope="col" sx={{ textAlign: 'right' }}>
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grades?.map((grade) => (
              <TableRow key={grade.id}>
                <TableCell sx={{ fontWeight: 500 }}>
                  {grade.students?.profiles?.[0]?.full_name}
                </TableCell>
                <TableCell>{grade.students?.admission_number}</TableCell>
                <TableCell>{grade.assessments?.name}</TableCell>
                <TableCell>
                  {grade.assessments?.courses?.code} -{" "}
                  {grade.assessments?.courses?.name}
                </TableCell>
                <TableCell>
                  {grade.score} / {grade.assessments?.total_marks}
                </TableCell>
                <TableCell>
                  {getGradeBadge(
                    grade.score,
                    grade.assessments?.total_marks || 100
                  )}
                </TableCell>
                <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {grade.remarks || "-"}
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="View grade"
                      onClick={() => handleViewGrade(grade.assessment_id)}
                    >
                      <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Edit grade"
                      onClick={() => handleEditGrade(grade.id)}
                    >
                      <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
            {grades?.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
                >
                  No grades found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>
    </Box>
  );
}
