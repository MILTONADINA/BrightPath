import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
import { ASSESSMENT_STATUS } from "@/lib/constants/grades";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { AssessmentFormFields } from "./AssessmentFormFields";
import { useToast } from "@/hooks/useToast";
import { fetchCoursesWithRelations } from "@/lib/api/classes";

const assessmentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  assessment_type: z.string().min(1, "Type is required"),
  class_section_id: z.string().min(1, "Class is required"),
  course_id: z.string().min(1, "Course is required"),
  term_id: z.string().min(1, "Term is required"),
  date: z.string().min(1, "Date is required"),
  max_marks: z.string().min(1, "Total marks is required"),
  passing_marks: z.string().min(1, "Passing marks is required"),
}).refine(
  (values) => Number(values.passing_marks) <= Number(values.max_marks),
  { message: "Passing marks cannot exceed total marks", path: ["passing_marks"] },
);

type AssessmentFormData = z.infer<typeof assessmentSchema>;

export default function CreateAssessmentDialog() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<AssessmentFormData>({
    resolver: zodFormResolver(assessmentSchema),
    defaultValues: {
      name: "",
      assessment_type: "",
      class_section_id: "",
      course_id: "",
      term_id: "",
      date: "",
      max_marks: "",
      passing_marks: "",
    },
  });

  const { data: classes } = useQuery({
    queryKey: ["class-sections"],
    queryFn: async () => {
      const response = await backendApi.get("/exams/completeness/class-sections", {
        params: { select: "id,name", orderBy: "name" }
      });
      return response.data;
    },
  });

  const { data: courses } = useQuery({
    queryKey: ["courses"],
    queryFn: () => fetchCoursesWithRelations() as Promise<Array<{ id: string; name: string; code: string }>>,
  });

  const { data: terms } = useQuery({
    queryKey: ["terms"],
    queryFn: async () => {
      // The "Term" dropdown must be backed by real `terms` rows: the backend
      // AssessmentsService.create() resolves term_id against the terms table
      // (assertRefOwned('term', ...)). Sourcing this from /settings/academic-years
      // bound an academic_year id to term_id, which is never in `terms` →
      // AUTH_TENANT_MISMATCH (403) on every create. GET /academic/terms returns
      // the actual terms rows ({ id, name }).
      const response = await backendApi.get("/academic/terms", {
        params: { select: "id,name", orderBy: "name" }
      });
      return response.data.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (values: AssessmentFormData) => {
      await backendApi.post("/assessments", {
        name: values.name,
        type: values.assessment_type,
        course_id: values.course_id,
        class_section_id: values.class_section_id,
        term_id: values.term_id,
        total_marks: Math.trunc(parseFloat(values.max_marks)),
        passing_marks: parseFloat(values.passing_marks),
        date: values.date,
        status: ASSESSMENT_STATUS.DRAFT,
      });
    },
    onSuccess: () => {
      toast({ title: "Assessment created successfully" });
      setOpen(false);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ["assessments"] });
    },
    onError: () => {
      toast({
        title: "Error creating assessment",
        variant: "destructive",
      });
    },
  });

  const submitForm = form.handleSubmit((data) => createMutation.mutate(data));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Assessment
        </Button>
      </DialogTrigger>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Create New Assessment</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={(e) => { void submitForm(e); /* mutate reports failures through onError */ }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <AssessmentFormFields form={form} classes={classes} courses={courses} terms={terms} />

            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'flex-end', gap: { xs: 1.5, sm: 1 }, pt: 2 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '0.875rem' } }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '0.875rem' } }}
              >
                {createMutation.isPending ? "Creating..." : "Create Assessment"}
              </Button>
            </Box>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
