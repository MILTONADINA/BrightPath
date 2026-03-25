import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ASSESSMENT_TYPES, ASSESSMENT_STATUS } from "@/lib/constants/grades";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";

const assessmentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  assessment_type: z.string().min(1, "Type is required"),
  class_section_id: z.string().min(1, "Class is required"),
  course_id: z.string().min(1, "Course is required"),
  term_id: z.string().min(1, "Term is required"),
  date: z.string().min(1, "Date is required"),
  max_marks: z.string().min(1, "Total marks is required"),
  passing_marks: z.string().min(1, "Passing marks is required"),
});

type AssessmentFormData = z.infer<typeof assessmentSchema>;

export default function CreateAssessmentDialog() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<AssessmentFormData>({
    resolver: zodResolver(assessmentSchema),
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

  const { data: classSections } = useQuery({
    queryKey: ["class-sections"],
    queryFn: async () => {
      const response = await backendApi.get("/class-sections", {
        params: { select: "id,name", orderBy: "name" }
      });
      return response.data;
    },
  });

  const { data: courses } = useQuery({
    queryKey: ["courses"],
    queryFn: async () => {
      const response = await backendApi.get("/courses", {
        params: { select: "id,name,code", orderBy: "name" }
      });
      return response.data;
    },
  });

  const { data: terms } = useQuery({
    queryKey: ["academic-years"],
    queryFn: async () => {
      const response = await backendApi.get("/academic-years", {
        params: { select: "id,name", orderBy: "name" }
      });
      return response.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (values: AssessmentFormData) => {
      await backendApi.post("/assessments", {
        name: values.name,
        assessment_type: values.assessment_type,
        class_section_id: values.class_section_id,
        course_id: values.course_id,
        term_id: values.term_id,
        date: values.date,
        max_marks: parseFloat(values.max_marks),
        passing_marks: parseFloat(values.passing_marks),
        status: ASSESSMENT_STATUS.DRAFT,
        workflow_status: ASSESSMENT_STATUS.DRAFT,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast({ title: "Assessment created successfully" });
      setOpen(false);
      form.reset();
    },
    onError: () => {
      toast({
        title: "Error creating assessment",
        variant: "destructive",
      });
    },
  });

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
            onSubmit={form.handleSubmit((data) => createMutation.mutate(data))}
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Assessment Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Mid-Term Exam" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="assessment_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Assessment Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ASSESSMENT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: { xs: 2, sm: 1.5 } }}>
              <FormField
                control={form.control}
                name="class_section_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>
                      Class
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}>
                          <SelectValue placeholder="Select class" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {classes?.map((cls) => (
                          <SelectItem key={cls.id} value={cls.id}>
                            {cls.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="course_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>
                      Course
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}>
                          <SelectValue placeholder="Select course" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {courses?.map((course) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.code} - {course.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: { xs: 2, sm: 1.5 } }}>
              <FormField
                control={form.control}
                name="term_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>Term</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}>
                          <SelectValue placeholder="Select term" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {terms?.map((term) => (
                          <SelectItem key={term.id} value={term.id}>
                            {term.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>Date</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: { xs: 2, sm: 1.5 } }}>
              <FormField
                control={form.control}
                name="max_marks"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>
                      Total Marks
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="100"
                        {...field}
                        sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="passing_marks"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>
                      Passing Marks
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="40"
                        {...field}
                        sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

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
