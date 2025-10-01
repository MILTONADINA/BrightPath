import { useState } from "react";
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
      <CardContent className="pt-6">
        <div className="space-y-4">
          <div className="space-y-2">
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
          </div>

          {selectedStudent && (
            <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
              <Avatar className="h-16 w-16">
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
                <h3 className="font-semibold text-lg">
                  {selectedStudent.profiles.full_name}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {selectedStudent.admission_number}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedStudent.enrollments?.[0]?.class_sections?.name || "Not enrolled"}
                </p>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
