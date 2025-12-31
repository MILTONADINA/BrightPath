import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBulkPromoteStudents } from "@/hooks/useBulkOperations";
import { useAcademicYears, useClassSections } from "@/hooks/useAcademicData";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ClassSectionWithDetails } from "@/types/database";

interface EnrollmentItem {
  id: string;
  student_id?: string;
  class_section_id?: string;
}

interface PromoteStudentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enrollments: EnrollmentItem[];
  currentClassSection: ClassSectionWithDetails;
}

export function PromoteStudentsDialog({
  open,
  onOpenChange,
  enrollments,
  currentClassSection,
}: PromoteStudentsDialogProps) {
  const [newClassSectionId, setNewClassSectionId] = useState("");
  const [newAcademicYearId, setNewAcademicYearId] = useState("");

  const { data: classSections } = useClassSections();
  const { data: academicYears } = useAcademicYears();
  const promoteMutation = useBulkPromoteStudents();

  const nextYear = academicYears?.find((year) => !year.is_current && new Date(year.start_date) > new Date());

  const handlePromote = async () => {
    if (!newClassSectionId || !newAcademicYearId) return;

    await promoteMutation.mutateAsync({
      enrollmentIds: enrollments.map((e) => e.id),
      newClassSectionId,
      newAcademicYearId,
    });

    onOpenChange(false);
    setNewClassSectionId("");
    setNewAcademicYearId("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUpIcon className="h-5 w-5" />
            Promote Students
          </DialogTitle>
          <DialogDescription>
            Promote {enrollments.length} students from <strong>{currentClassSection?.name}</strong> to a new class
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <WarningIcon className="h-4 w-4" />
          <AlertDescription>
            This action will:
            <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
              <li>Mark current enrollments as "completed"</li>
              <li>Create new enrollments in the selected class</li>
              <li>Preserve all historical records (grades, attendance, etc.)</li>
            </ul>
          </AlertDescription>
        </Alert>

        <div className="space-y-4">
          <div className="bg-muted p-4 rounded-lg space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Current Class:</span>
              <Badge variant="outline">{currentClassSection?.name}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Students to Promote:</span>
              <Badge>{enrollments.length}</Badge>
            </div>
          </div>

          <div className="space-y-2">
            <Label>New Academic Year *</Label>
            <Select value={newAcademicYearId} onValueChange={setNewAcademicYearId}>
              <SelectTrigger>
                <SelectValue placeholder="Select academic year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears?.map((year) => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} {year.is_current && "(Current)"}
                    {nextYear?.id === year.id && " (Next Year)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>New Class</Label>
            <Select value={newClassSectionId} onValueChange={setNewClassSectionId}>
              <SelectTrigger>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {classSections
                  ?.filter((section) => section.id !== currentClassSection?.id)
                  .map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          {newClassSectionId && newAcademicYearId && (
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
              <p className="font-semibold text-sm mb-2">Promotion Summary:</p>
              <p className="text-sm">
                <strong>{enrollments.length} students</strong> will be promoted from{" "}
                <strong>{currentClassSection?.name}</strong> to{" "}
                <strong>{classSections?.find((c) => c.id === newClassSectionId)?.name}</strong> for{" "}
                <strong>{academicYears?.find((y) => y.id === newAcademicYearId)?.name}</strong>
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handlePromote}
            disabled={!newClassSectionId || !newAcademicYearId || promoteMutation.isPending}
          >
            {promoteMutation.isPending ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Promoting...
              </>
            ) : (
              `Promote ${enrollments.length} Students`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
