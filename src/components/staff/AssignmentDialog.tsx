import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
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
import { Checkbox } from "@/components/ui/checkbox";
import { useAssignSubject, useStaff } from "@/hooks/queries/useStaff";
import { useCourses } from "@/hooks/useAcademicData";
import { useClassSections } from "@/hooks/useAcademicData";
import { prodConsole } from "@/lib/production-logger";

interface CreateAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignment?: {
    staff_id?: string;
    course_id?: string;
    class_section_id?: string;
    is_primary?: boolean;
  };
}

export function CreateAssignmentDialog({
  open,
  onOpenChange,
  assignment,
}: CreateAssignmentDialogProps) {
  const createMutation = useAssignSubject();
  const { data: staff } = useStaff();
  const { data: courses } = useCourses();
  const { data: classSections } = useClassSections();

  const [formData, setFormData] = useState({
    staff_id: "",
    course_id: "",
    class_id: "",
    is_primary: false,
  });

  useEffect(() => {
    if (assignment) {
      setFormData({
        staff_id: assignment.staff_id || "",
        course_id: assignment.course_id || "",
        class_section_id: assignment.class_section_id || "",
        is_primary: assignment.is_primary || false,
      });
    } else if (!open) {
      setFormData({
        staff_id: "",
        course_id: "",
        class_section_id: "",
        is_primary: false,
      });
    }
  }, [assignment, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await createMutation.mutateAsync(formData);
      onOpenChange(false);
    } catch (error) {
      prodConsole.error("Failed to create assignment:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {assignment ? "Edit Assignment" : "Create Teacher Assignment"}
          </DialogTitle>
          <DialogDescription>
            Assign a teacher to a course and class section
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="staff_id">Teacher *</Label>
              <Select
                value={formData.staff_id}
                onValueChange={(value) => setFormData({ ...formData, staff_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select teacher" />
                </SelectTrigger>
                <SelectContent>
                  {staff?.map((s: unknown) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.profiles?.full_name || "N/A"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="course_id">Course *</Label>
              <Select
                value={formData.course_id}
                onValueChange={(value) => setFormData({ ...formData, course_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select course" />
                </SelectTrigger>
                <SelectContent>
                  {courses?.map((course: unknown) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.code} - {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class_section_id">Class Section *</Label>
              <Select
                value={formData.class_section_id}
                onValueChange={(value) => setFormData({ ...formData, class_section_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select class section" />
                </SelectTrigger>
                <SelectContent>
                  {classSections?.map((section: unknown) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Checkbox
                id="is_primary"
                checked={formData.is_primary}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_primary: checked as boolean })
                }
              />
              <Label htmlFor="is_primary" sx={{ fontSize: '0.875rem', fontWeight: 400 }}>
                Primary Teacher (Main instructor for this course)
              </Label>
            </Box>
          </Box>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && (
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              )}
              {assignment ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
