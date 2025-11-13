import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateEnrollment } from "@/hooks/useEnrollments";
import { useAcademicYears, useClassSections } from "@/hooks/useAcademicData";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { ClassSectionWithDetails } from "@/types/database";

interface EnrollStudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  studentName: string;
}

export function EnrollStudentDialog({
  open,
  onOpenChange,
  studentId,
  studentName
}: EnrollStudentDialogProps) {
  const createEnrollment = useCreateEnrollment();
  const { data: academicYears } = useAcademicYears();
  const { data: classSections } = useClassSections();
  const { profile } = useAuth();

  const [formData, setFormData] = useState({
    class_section_id: "",
    academic_year_id: "",
    enrollment_date: new Date().toISOString().split("T")[0],
  });

  // Get current academic year
  const currentYear = academicYears?.find((year) => year.is_current);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Note: tenant_id is auto-populated by database trigger (but required by TS)
    await createEnrollment.mutateAsync({
      student_id: studentId,
      class_section_id: formData.class_section_id,
      academic_year_id: formData.academic_year_id || currentYear?.id || "",
      enrollment_date: formData.enrollment_date,
      status: "active",
      tenant_id: profile?.tenant_id || "",
    });

    // Reset and close
    setFormData({
      class_section_id: "",
      academic_year_id: "",
      enrollment_date: new Date().toISOString().split("T")[0],
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-2xl sm:text-xl font-bold">Enroll Student</DialogTitle>
          <DialogDescription className="text-lg sm:text-sm">
            Enroll <strong>{studentName}</strong> in a class section
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-5 sm:space-y-4 py-5 sm:py-4">
            {!academicYears || academicYears.length === 0 ? (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 p-5 sm:p-4">
                <p className="text-base sm:text-sm text-destructive">
                  No academic years found. Please create an academic year first in Academic Setup.
                </p>
              </div>
            ) : !classSections || classSections.length === 0 ? (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 p-5 sm:p-4">
                <p className="text-base sm:text-sm text-destructive">
                  No class sections found. Please create class sections first in Academic Setup.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2.5 sm:space-y-2">
                  <Label htmlFor="class_section_id" className="text-base sm:text-sm">Class Section *</Label>
                  <Select
                    value={formData.class_section_id}
                    onValueChange={(value) =>
                      setFormData({ ...formData, class_section_id: value })
                    }
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select class section" />
                    </SelectTrigger>
                    <SelectContent>
                      {classSections.map((section: ClassSectionWithDetails) => (
                        <SelectItem key={section.id} value={section.id}>
                          {section.name} {section.programs?.name ? `(${section.programs.name})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="academic_year_id">Academic Year</Label>
                  <Select
                    value={formData.academic_year_id || currentYear?.id || ""}
                    onValueChange={(value) =>
                      setFormData({ ...formData, academic_year_id: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={currentYear?.name || "Select academic year"} />
                    </SelectTrigger>
                    <SelectContent>
                      {academicYears.map((year) => (
                        <SelectItem key={year.id} value={year.id}>
                          {year.name} {year.is_current ? "(Current)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Defaults to current academic year
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="enrollment_date">Enrollment Date</Label>
                  <Input
                    id="enrollment_date"
                    type="date"
                    value={formData.enrollment_date}
                    onChange={(e) =>
                      setFormData({ ...formData, enrollment_date: e.target.value })
                    }
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="min-h-[52px] sm:min-h-[40px] text-lg sm:text-sm w-full sm:w-auto touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                createEnrollment.isPending ||
                !academicYears ||
                academicYears.length === 0 ||
                !classSections ||
                classSections.length === 0
              }
              className="min-h-[52px] sm:min-h-[40px] text-lg sm:text-sm w-full sm:w-auto touch-manipulation"
            >
              {createEnrollment.isPending ? "Enrolling..." : "Enroll Student"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
