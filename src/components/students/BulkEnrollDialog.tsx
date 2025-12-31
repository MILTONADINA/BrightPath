import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PeopleIcon from "@mui/icons-material/People";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useBulkEnrollStudents } from "@/hooks/useBulkOperations";
import { useAcademicYears, useClassSections } from "@/hooks/useAcademicData";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { StudentWithFullProfile } from "@/types/database";

interface BulkEnrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: StudentWithFullProfile[];
}

export function BulkEnrollDialog({ open, onOpenChange, students }: BulkEnrollDialogProps) {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [classSectionId, setClassSectionId] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");

  const { data: classSections } = useClassSections();
  const { data: academicYears } = useAcademicYears();
  const bulkEnrollMutation = useBulkEnrollStudents();

  const handleToggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleSelectAll = () => {
    if (selectedStudentIds.length === students.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(students.map((s) => s.id));
    }
  };

  const handleSubmit = async () => {
    if (!classSectionId || !academicYearId) {
      return;
    }

    await bulkEnrollMutation.mutateAsync({
      studentIds: selectedStudentIds,
      classSectionId,
      academicYearId,
    });

    onOpenChange(false);
    setSelectedStudentIds([]);
    setClassSectionId("");
    setAcademicYearId("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PeopleIcon className="h-5 w-5" />
            Bulk Enroll Students
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Academic Year</Label>
            <Select value={academicYearId} onValueChange={setAcademicYearId}>
              <SelectTrigger>
                <SelectValue placeholder="Select academic year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears?.map((year) => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} {year.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Class Section</Label>
            <Select value={classSectionId} onValueChange={setClassSectionId}>
              <SelectTrigger>
                <SelectValue placeholder="Select class section" />
              </SelectTrigger>
              <SelectContent>
                {classSections?.map((section) => (
                  <SelectItem key={section.id} value={section.id}>
                    {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Select Students ({selectedStudentIds.length} selected)</Label>
              <Button variant="outline" size="sm" onClick={handleSelectAll}>
                {selectedStudentIds.length === students.length ? "Deselect All" : "Select All"}
              </Button>
            </div>
            <ScrollArea className="h-[300px] border rounded-md p-4">
              <div className="space-y-2">
                {students.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between p-2 hover:bg-muted rounded-md"
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={selectedStudentIds.includes(student.id)}
                        onCheckedChange={() => handleToggleStudent(student.id)}
                      />
                       <div>
                        <p className="font-medium">{student.profile?.full_name}</p>
                        <p className="text-sm text-muted-foreground">{student.admission_number}</p>
                      </div>
                    </div>
                    <Badge variant={student.status === "active" ? "default" : "secondary"}>
                      {student.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              selectedStudentIds.length === 0 ||
              !classSectionId ||
              !academicYearId ||
              bulkEnrollMutation.isPending
            }
          >
            {bulkEnrollMutation.isPending ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Enrolling...
              </>
            ) : (
              `Enroll ${selectedStudentIds.length} Students`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
