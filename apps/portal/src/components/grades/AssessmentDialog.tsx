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
import { AssessmentMarksFields } from "@/components/grades/AssessmentMarksFields";
import {
  useClassSections,
  useTerms,
  useCourses,
} from "@/hooks/useAcademicData";
import type { ClassSectionWithProgram, CourseWithRelations } from "@/types/database";
import type { Assessment } from "@/lib/api/grades";
import { ErrorState } from "@/components/shared/ErrorState";
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";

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
  const classesQuery = useClassSections();
  const termsQuery = useTerms();
  const coursesQuery = useCourses();
  const { data: classSections } = classesQuery;
  const { data: terms } = termsQuery;
  const { data: courses } = coursesQuery;
  const lookupsLoading = classesQuery.isLoading || termsQuery.isLoading || coursesQuery.isLoading;
  const lookupError = classesQuery.error ?? termsQuery.error ?? coursesQuery.error;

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
        class_id: assessment.class_section_id || assessment.class_id || "",
        course_id: assessment.course_id || "",
        term_id: assessment.term_id || "",
        name: assessment.name,
        assessment_type: assessment.type,
        date: assessment.date || "",
        total_marks: assessment.max_marks || 100,
        passing_marks: assessment.passing_marks || 40,
      });
    } else {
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
    try {
      const submitData = {
        name: formData.name,
        type: formData.assessment_type,
        class_section_id: formData.class_id || undefined,
        course_id: formData.course_id && formData.course_id !== "none"
          ? formData.course_id
          : undefined,
        term_id: formData.term_id || undefined,
        total_marks: formData.total_marks,
        passing_marks: formData.passing_marks,
        date: formData.date || undefined,
        // Only stamp DRAFT on create. On edit, omit status so the backend leaves
        // the current workflow state untouched — sending DRAFT would silently
        // revert an already-published assessment back to draft (state regression).
        status: assessment ? undefined : ASSESSMENT_STATUS.DRAFT,
      } as unknown as Parameters<typeof createMutation.mutateAsync>[0];
      if (assessment) {
        await updateMutation.mutateAsync({
          id: assessment.id,
          data: submitData,
        });
      } else {
        await createMutation.mutateAsync(submitData);
      }
      onOpenChange(false);
    } catch { /* useCreateAssessment / useUpdateAssessment onError already toasts the failure; keep the dialog open */ }
  };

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
        {lookupsLoading && (
          <Box role="status" sx={{ py: 4, textAlign: "center" }}>
            Loading assessment options…
          </Box>
        )}
        {lookupError && (
          <ErrorState
            error={lookupError}
            title="Assessment options unavailable"
            retry={() => {
              void classesQuery.refetch();
              void termsQuery.refetch();
              void coursesQuery.refetch();
            }}
          />
        )}
        <Box component="form" onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}>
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
                    {!lookupsLoading && !lookupError && classSections?.length === 0 && (
                      <SelectItem value="unavailable" disabled>No classes configured</SelectItem>
                    )}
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
                    {!lookupsLoading && !lookupError && courses?.length === 0 && (
                      <SelectItem value="unavailable" disabled>No courses configured</SelectItem>
                    )}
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
                    {!lookupsLoading && !lookupError && terms?.length === 0 && (
                      <SelectItem value="unavailable" disabled>No terms configured</SelectItem>
                    )}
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

            <AssessmentMarksFields
              date={formData.date}
              totalMarks={formData.total_marks}
              passingMarks={formData.passing_marks}
              onDateChange={(value) => setFormData({ ...formData, date: value })}
              onTotalMarksChange={(value) => setFormData({ ...formData, total_marks: value })}
              onPassingMarksChange={(value) => setFormData({ ...formData, passing_marks: value })}
            />
          </Box>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <OfflineFormBoundary workflowId="grades.assessment.save" dataClass="assessment_record"><Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending || lookupsLoading || !!lookupError}
            >
              {assessment ? "Update" : "Create"} Assessment
            </Button></OfflineFormBoundary>
          </DialogFooter>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
