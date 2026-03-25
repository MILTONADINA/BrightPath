import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import { ASSESSMENT_TYPES, ASSESSMENT_STATUS } from "@/lib/constants/grades";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateAssessment, useUpdateAssessment } from "@/hooks/useGrades";
import {
  useClassSections,
  useTerms,
  useCourses,
} from "@/hooks/useAcademicData";
import type {
  Assessment,
  ClassSectionWithProgram,
  CourseWithRelations,
} from "@/types/database";

interface CreateAssessmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assessment?: Assessment;
}

export function CreateAssessmentDialog({
  open,
  onOpenChange,
  assessment,
}: CreateAssessmentDialogProps) {
  const createMutation = useCreateAssessment();
  const updateMutation = useUpdateAssessment();
  const { data: classSections } = useClassSections();
  const { data: terms } = useTerms();
  const { data: courses } = useCourses();

  const [formData, setFormData] = useState({
    class_id: "",
    course_id: "",
    term_id: "",
    name: "",
    assessment_type: "exam",
    date: "",
    total_marks: 100,
    passing_marks: 40,
  });

  useEffect(() => {
    if (assessment) {
      setFormData({
        class_id: assessment.class_id,
        course_id: assessment.course_id || "",
        term_id: assessment.term_id,
        name: assessment.name,
        assessment_type: assessment.assessment_type,
        date: assessment.date || "",
        total_marks: assessment.total_marks || 100,
        passing_marks: assessment.passing_marks || 40,
      });
    } else {
      // Reset form when opening for new assessment
      setFormData({
        class_id: "",
        course_id: "",
        term_id: "",
        name: "",
        assessment_type: ASSESSMENT_TYPES[0].value,
        date: "",
        total_marks: 100,
        passing_marks: 40,
      });
    }
  }, [assessment, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submitData = {
      ...formData,
      course_id: formData.course_id || null,
      date: formData.date || null,
      date: formData.date || null,
      status: ASSESSMENT_STATUS.DRAFT,
    };

    if (assessment) {
      await updateMutation.mutateAsync({
        id: assessment.id,
        data: submitData,
      });
    } else {
      await createMutation.mutateAsync(submitData);
    }

    onOpenChange(false);
  };

  // Get current term
  const currentTerm = terms?.find((t) => t.is_current);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>
            {assessment ? "Edit Assessment" : "Create Assessment"}
          </DialogTitle>
          <DialogDescription>
            {assessment
              ? "Update the assessment details"
              : "Create a new exam, test, or assignment"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="class_id">Class Section *</Label>
                <Select
                  value={formData.class_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, class_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classSections?.map((section: ClassSectionWithProgram) => (
                      <SelectItem key={section.id} value={section.id}>
                        {section.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="course_id">Course (Optional)</Label>
                <Select
                  value={formData.course_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, course_id: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {courses?.map((course: CourseWithRelations) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.code} - {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="term_id">Term *</Label>
                <Select
                  value={formData.term_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, term_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={currentTerm?.name || "Select term"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {terms?.map((term) => (
                      <SelectItem key={term.id} value={term.id}>
                        {term.name} {term.is_current && "(Current)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="assessment_type">Type *</Label>
                <Select
                  value={formData.assessment_type}
                  onValueChange={(value) =>
                    setFormData({ ...formData, assessment_type: value })
                  }
                  required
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Assessment Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Mathematics Mid-Term Exam, Biology CAT 1"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                required
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) =>
                    setFormData({ ...formData, date: e.target.value })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="total_marks">Total Marks *</Label>
                <Input
                  id="total_marks"
                  type="number"
                  min="1"
                  max="1000"
                  value={formData.total_marks}
                  onChange={(e) => {
                    const value = parseInt(e.target.value) || 0;
                    setFormData({
                      ...formData,
                      total_marks: Math.min(Math.max(value, 1), 1000),
                    });
                  }}
                  required
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="passing_marks">Passing Marks</Label>
                <Input
                  id="passing_marks"
                  type="number"
                  min="0"
                  max={formData.total_marks}
                  value={formData.passing_marks}
                  onChange={(e) => {
                    const value = parseInt(e.target.value) || 0;
                    setFormData({
                      ...formData,
                      passing_marks: Math.min(
                        Math.max(value, 0),
                        formData.total_marks
                      ),
                    });
                  }}
                />
              </Box>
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
            <Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {assessment ? "Update" : "Create"} Assessment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
