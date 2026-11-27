import { useState } from "react";
import Box from "@mui/material/Box";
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
import { BulkPartialResultAlert } from "@/components/shared/BulkPartialResultAlert";
import { prodConsole } from "@/lib/production-logger";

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

  // gradeLevelId is REQUIRED by the bulk-students endpoint — derive it from the
  // selected class section (each class row carries its grade_level_id).
  const selectedSection = classSections?.find((s) => s.id === classSectionId);
  const gradeLevelId = selectedSection?.grade_level_id ?? "";

  const handleSubmit = async () => {
    try {
      if (!classSectionId || !academicYearId || !gradeLevelId) {
        return;
      }

      const result = await bulkEnrollMutation.mutateAsync({
        studentIds: selectedStudentIds,
        classSectionId,
        gradeLevelId,
        academicYearId,
      });

      if (result.failed > 0) {
        setSelectedStudentIds(
          result.outcomes
            .filter((outcome) => outcome.status === "failed")
            .map((outcome) => outcome.requestedId),
        );
        return;
      }

      bulkEnrollMutation.reset?.();
      onOpenChange(false);
      setSelectedStudentIds([]);
      setClassSectionId("");
      setAcademicYearId("");
    } catch (error: unknown) {
      // useBulkEnrollStudents.onError already toasts; log for diagnostics.
      prodConsole.error("[BulkEnrollDialog] Submit failed:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 20, width: 20 }} />
            Bulk Enroll Students
          </DialogTitle>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label>Select Students ({selectedStudentIds.length} selected)</Label>
              <Button variant="outline" size="sm" onClick={handleSelectAll}>
                {selectedStudentIds.length === students.length ? "Deselect All" : "Select All"}
              </Button>
            </Box>
            <ScrollArea sx={{ height: '300px', border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {students.map((student) => (
                  <Box
                    key={student.id}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Checkbox
                        checked={selectedStudentIds.includes(student.id)}
                        onCheckedChange={() => handleToggleStudent(student.id)}
                      />
                       <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.profile?.full_name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{student.admission_number}</Box>
                      </Box>
                    </Box>
                    <Badge variant={student.current_status === "active" ? "default" : "secondary"}>
                      {student.current_status}
                    </Badge>
                  </Box>
                ))}
              </Box>
            </ScrollArea>
          </Box>
          <BulkPartialResultAlert
            outcomes={bulkEnrollMutation.data?.outcomes}
            labelFor={(id) => {
              const student = students.find((row) => row.id === id);
              return student?.profile?.full_name || student?.admission_number || id;
            }}
          />
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => { void handleSubmit(); }}
            disabled={
              selectedStudentIds.length === 0 ||
              !classSectionId ||
              !gradeLevelId ||
              !academicYearId ||
              bulkEnrollMutation.isPending
            }
          >
            {bulkEnrollMutation.isPending ? (
              <>
                <CircularProgress size={16} sx={{ mr: 1 }} />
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
