import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useStudents } from "@/hooks/useStudents";
import { Box } from "@mui/material";

interface StudentSelectorProps {
  onStudentChange: (studentId: string) => void;
  selectedStudentId?: string;
}

/**
 * Shape actually returned by the `/students` list endpoint (STUDENTS_LIST_SELECT):
 * flat snake_case name fields, no `profiles`/`photo_url` (PII-clamped on the list
 * path), and the enrolled class reached via
 * student_enrollments[].class_sections.classes.name.
 */
interface StudentListRow {
  id: string;
  admission_number?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  student_enrollments?: Array<{
    class_sections?: { classes?: { name?: string | null } | null } | null;
  }> | null;
}

const fullNameOf = (s: StudentListRow): string =>
  `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim();

const initialsOf = (name: string): string =>
  name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

export function StudentSelector({
  onStudentChange,
  selectedStudentId,
}: StudentSelectorProps) {
  const { data } = useStudents();
  const students = (data ?? []) as unknown as StudentListRow[];
  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const selectedName = selectedStudent ? fullNameOf(selectedStudent) : "";

  return (
    <Card>
      <CardContent sx={{ pt: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="student-select">Select Student</Label>
            <Select value={selectedStudentId} onValueChange={onStudentChange}>
              <SelectTrigger id="student-select">
                <SelectValue placeholder="Choose a student" />
              </SelectTrigger>
              <SelectContent>
                {students.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {fullNameOf(student)} - {student.admission_number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          {selectedStudent && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
              <Avatar sx={{ height: 64, width: 64 }}>
                <AvatarImage src="" />
                <AvatarFallback>{initialsOf(selectedName)}</AvatarFallback>
              </Avatar>
              <div>
                <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>
                  {selectedName}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selectedStudent.admission_number}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {selectedStudent.student_enrollments?.[0]?.class_sections?.classes?.name ||
                    "Not enrolled"}
                </Box>
              </div>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
