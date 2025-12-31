import { useQuery } from "@tanstack/react-query";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { supabase } from "@/integrations/supabase/client";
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

      const query = supabase
        .from("grades")
        .select(
          `
          *,
          students!student_id (
            admission_number,
            profiles!user_id (full_name)
          ),
          assessments (
            name,
            total_marks,
            courses (name, code)
          )
        `
        )
        .order("created_at", { ascending: false })
        .limit(100)
        .returns<GradeWithDetails[]>();

      const { data, error } = await query;
      if (error) throw error;
      return data;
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
    return <div className="text-center py-8">Loading grades...</div>;
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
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
              <TableHead scope="col" className="text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grades?.map((grade) => (
              <TableRow key={grade.id}>
                <TableCell className="font-medium">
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
                <TableCell className="max-w-xs truncate">
                  {grade.remarks || "-"}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      aria-label="View grade"
                      onClick={() => handleViewGrade(grade.assessment_id)}
                    >
                      <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      aria-label="Edit grade"
                      onClick={() => handleEditGrade(grade.id)}
                    >
                      <EditIcon className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {grades?.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-muted-foreground"
                >
                  No grades found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
