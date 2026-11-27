import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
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
  FormDescription,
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
import { useCreateExamPeriod } from "@/hooks/useTertiaryExams";
import { Box } from "@mui/material";
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";

const periodSchema = z
  .object({
    name: z.string().min(1, "Period name is required").max(150),
    semester_id: z.string().uuid("A valid semester ID (UUID) is required"),
    start_date: z.string().min(1, "Start date is required"),
    end_date: z.string().min(1, "End date is required"),
    status: z.string().optional(),
  })
  .refine((v) => v.end_date >= v.start_date, {
    message: "End date must be on or after the start date",
    path: ["end_date"],
  });

type PeriodFormData = z.infer<typeof periodSchema>;

export default function CreateExamPeriodDialog() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const createPeriod = useCreateExamPeriod();

  const form = useForm<PeriodFormData>({
    resolver: zodFormResolver(periodSchema),
    defaultValues: {
      name: "",
      semester_id: "",
      start_date: "",
      end_date: "",
      status: "planned",
    },
  });

  const handleSubmit = async (values: PeriodFormData) => {
    try {
      await createPeriod.mutateAsync({
        semester_id: values.semester_id,
        name: values.name,
        start_date: values.start_date,
        end_date: values.end_date,
        status: values.status || undefined,
      });
      setOpen(false);
      form.reset();
    } catch (error) {
      toast({
        title: "Error creating exam period",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Create Exam Period
        </Button>
      </DialogTrigger>
      <DialogContent sx={{ maxWidth: "lg" }}>
        <DialogHeader>
          <DialogTitle>Create Exam Period</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <Box
            component="form"
            onSubmit={(e) => { void form.handleSubmit(handleSubmit)(e); }}
            sx={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Period Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., End of Semester 1" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="semester_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Semester ID</FormLabel>
                  <FormControl>
                    <Input placeholder="Semester UUID" {...field} />
                  </FormControl>
                  <FormDescription>
                    The semester this exam period belongs to.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: 2,
              }}
            >
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="planned">Planned</SelectItem>
                      <SelectItem value="registration_open">
                        Registration Open
                      </SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box
              sx={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 1,
                pt: 2,
              }}
            >
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <OfflineFormBoundary workflowId="exams.period.create" dataClass="exam_schedule"><Button type="submit" disabled={createPeriod.isPending}>
                {createPeriod.isPending ? "Creating..." : "Create Period"}
              </Button></OfflineFormBoundary>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
