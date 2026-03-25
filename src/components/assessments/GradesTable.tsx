import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { fetchGradesWithRelations } from "@/lib/api/grades";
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
    navigate(`/grades/assessment/${assessmentId}`);
  };

  const handleEditGrade = (gradeId: string) => {
    toast.info("Opening grade editor...");
    navigate(`/teacher/grade-entry?gradeId=${gradeId}`);
  };

  const { data: grades, isLoading } = useQuery({
    queryKey: ["grades", searchQuery],
    queryFn: async () => {
      // Define the expected return type to avoid "Type instantiation is excessively deep" error

      const data = await fetchGradesWithRelations(searchQuery?.trim() || undefined);
      return data as unknown as GradeWithDetails[];
    },
  });

  const getGradeBadge = (score: number, totalMarks: number) => {
    const percentage = (score / totalMarks) * 100;
    if (percentage >= 80) return <Badge>A</Badge>;
    if (percentage >= 70) return <Badge variant="secondary">B</Badge>;
    if (percentage >= 60) return <Badge variant="outline">C</Badge>;
    if (percentage >= 50) return <Badge variant="outline">D</Badge>;
    return <Badge variant="destructive">F</Badge>;
  };

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading grades...</Box>;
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
