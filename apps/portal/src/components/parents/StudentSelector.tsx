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

export function StudentSelector({
  onStudentChange,
  selectedStudentId,
}: StudentSelectorProps) {
  const { data: students } = useStudents();
  const selectedStudent = students?.find((s) => s.id === selectedStudentId);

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
                {students?.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.profiles.full_name} - {student.admission_number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          {selectedStudent && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
              <Avatar sx={{ height: 64, width: 64 }}>
                <AvatarImage src={selectedStudent.profiles.avatar_url || ""} />
                <AvatarFallback>
                  {selectedStudent.profiles.full_name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>
                  {selectedStudent.profiles.full_name}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selectedStudent.admission_number}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {selectedStudent.enrollments?.[0]?.class_sections?.name || "Not enrolled"}
                </Box>
              </div>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
