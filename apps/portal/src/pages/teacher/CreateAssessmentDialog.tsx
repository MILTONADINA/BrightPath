/**
 * Create Assessment Dialog for Teacher Assessments page
 */

import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
// Single canonical source of truth — must match the backend AssessmentType
// @IsEnum. Importing it (instead of a hand-maintained local copy) guarantees
// the dropdown can never offer an option the backend rejects with a 400.
// Mirrors the already-aligned sibling exam/AssessmentFormDialog.tsx (R108).
import { ASSESSMENT_TYPES } from "@/lib/constants/grades";

interface Course {
  id: string;
  name: string;
  code: string;
}

interface ClassSection {
  id: string;
  name: string;
}

interface CreateAssessmentFormData {
  name: string;
  assessment_type: string;
  total_marks: number;
  date: string;
  course_id: string;
  class_id: string;
}

interface CreateAssessmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: CreateAssessmentFormData;
  onFormDataChange: (data: CreateAssessmentFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  courses: Course[] | undefined;
  classes: ClassSection[] | undefined;
}

export function CreateAssessmentDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isPending,
  courses,
  classes,
}: CreateAssessmentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Assessment</DialogTitle>
          <DialogDescription>
            Create a new assessment for your students
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Assessment Name *</Label>
            <Input
              id="name"
              placeholder="e.g., Mid-term Exam"
              value={formData.name}
              onChange={(e) => onFormDataChange({ ...formData, name: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="type">Type</Label>
              <Select
                value={formData.assessment_type}
                onValueChange={(v) => onFormDataChange({ ...formData, assessment_type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSESSMENT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="marks">Total Marks</Label>
              <Input
                id="marks"
                type="number"
                value={formData.total_marks}
                onChange={(e) => onFormDataChange({ ...formData, total_marks: Number(e.target.value) })}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={formData.date}
              onChange={(e) => onFormDataChange({ ...formData, date: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="course">Course *</Label>
            <Select
              value={formData.course_id}
              onValueChange={(v) => onFormDataChange({ ...formData, course_id: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a course" />
              </SelectTrigger>
              <SelectContent>
                {courses?.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.name} ({course.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="class">Class *</Label>
            <Select
              value={formData.class_id}
              onValueChange={(v) => onFormDataChange({ ...formData, class_id: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a class" />
              </SelectTrigger>
              <SelectContent>
                {classes?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? "Creating..." : "Create Assessment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
