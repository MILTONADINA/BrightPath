import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { GradeData } from "@/hooks/useGradeEntry";

interface Enrollment {
  student_id: string;
  students?: {
    profiles?: { full_name?: string } | null;
    admission_number?: string;
  } | null;
}

interface GradeTableProps {
  enrollments: Enrollment[] | undefined;
  grades: Record<string, GradeData>;
  totalMarks: number;
  passingMarks: number | null | undefined;
  onScoreChange: (studentId: string, score: string) => void;
  onRemarksChange: (studentId: string, remarks: string) => void;
}

export function GradeTable({
  enrollments,
  grades,
  totalMarks,
  passingMarks,
  onScoreChange,
  onRemarksChange,
}: GradeTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Enter Grades</CardTitle>
        <CardDescription>
          Enter scores for each student. Letter grades will be calculated
          automatically.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!enrollments || enrollments.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
            No students enrolled in this class
          </Box>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead sx={{ width: "60px" }}>#</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Admission No.</TableHead>
                <TableHead sx={{ width: "120px" }}>Score</TableHead>
                <TableHead sx={{ width: "80px" }}>Grade</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead sx={{ width: "80px" }}>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enrollments.map((enrollment, index) => {
                const studentId = enrollment.student_id;
                const gradeData = grades[studentId] || {
                  score: null,
                  grade: "",
                  remarks: "",
                };
                const isPass =
                  gradeData.score !== null &&
                  passingMarks != null &&
                  gradeData.score >= passingMarks;

                return (
                  <TableRow key={studentId}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {enrollment.students?.profiles?.full_name || "N/A"}
                    </TableCell>
                    <TableCell>
                      {enrollment.students?.admission_number}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        max={totalMarks || 100}
                        step="0.1"
                        value={gradeData.score ?? ""}
                        onChange={(e) =>
                          onScoreChange(studentId, e.target.value)
                        }
                        placeholder="0"
                        sx={{ width: "100%" }}
                      />
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          gradeData.score !== null
                            ? isPass
                              ? "default"
                              : "destructive"
                            : "secondary"
                        }
                      >
                        {gradeData.grade || "-"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Input
                        placeholder="Good, Excellent, Needs improvement..."
                        value={gradeData.remarks}
                        onChange={(e) =>
                          onRemarksChange(studentId, e.target.value)
                        }
                        sx={{ width: "100%" }}
                      />
                    </TableCell>
                    <TableCell>
                      {gradeData.score !== null ? (
                        <CheckCircleIcon
                          sx={{ height: 16, width: 16, color: "success.main" }}
                        />
                      ) : (
                        <Box
                          component="span"
                          sx={{ fontSize: "0.75rem", color: "text.secondary" }}
                        >
                          Pending
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
