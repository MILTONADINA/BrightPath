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
import {
  useCreateExamTimetableEntry,
  useExamVenues,
} from "@/hooks/useTertiaryExams";
import { useCourseOfferings } from "@/hooks/queries/useTertiaryTVET";
import { Box } from "@mui/material";
import { ErrorState } from '@/components/shared/ErrorState';

const NO_VENUE = "__none__";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const scheduleSchema = z
  .object({
    course_offering_id: z
      .string()
      .uuid("A valid course offering is required"),
    exam_venue_id: z.string().optional(),
    exam_date: z.string().min(1, "Exam date is required"),
    start_time: z.string().regex(TIME_REGEX, "Start time must be HH:mm"),
    end_time: z.string().regex(TIME_REGEX, "End time must be HH:mm"),
  })
  .refine((v) => v.end_time > v.start_time, {
    message: "End time must be after the start time",
    path: ["end_time"],
  });

type ScheduleFormData = z.infer<typeof scheduleSchema>;

interface ScheduleExamDialogProps {
  examPeriodId: string;
}

interface OfferingLike {
  id: string;
  course_id?: string;
}

interface VenueLike {
  id: string;
  venue_name?: string;
}

export default function ScheduleExamDialog({
  examPeriodId,
}: ScheduleExamDialogProps) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const createEntry = useCreateExamTimetableEntry();
  const offeringsQuery = useCourseOfferings();
  const venuesQuery = useExamVenues();
  const { data: offeringsData } = offeringsQuery;
  const { data: venuesData } = venuesQuery;

  const offerings: OfferingLike[] = Array.isArray(offeringsData)
    ? (offeringsData as OfferingLike[])
    : [];
  const venues: VenueLike[] = Array.isArray(venuesData)
    ? (venuesData as VenueLike[])
    : [];

  const form = useForm<ScheduleFormData>({
    resolver: zodFormResolver(scheduleSchema),
    defaultValues: {
      course_offering_id: "",
      exam_venue_id: NO_VENUE,
      exam_date: "",
      start_time: "",
      end_time: "",
    },
  });

  const readError = offeringsQuery.error ?? venuesQuery.error;
  if (readError) {
    return <ErrorState error={readError} title="Exam scheduling data unavailable"
      retry={() => void Promise.all([offeringsQuery.refetch(), venuesQuery.refetch()])} />;
  }

  const handleSubmit = async (values: ScheduleFormData) => {
    try {
      await createEntry.mutateAsync({
        exam_period_id: examPeriodId,
        course_offering_id: values.course_offering_id,
        exam_venue_id:
          values.exam_venue_id && values.exam_venue_id !== NO_VENUE
            ? values.exam_venue_id
            : undefined,
        exam_date: values.exam_date,
        start_time: values.start_time,
        end_time: values.end_time,
      });
      setOpen(false);
      form.reset();
    } catch (error) {
      toast({
        title: "Error scheduling exam",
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
          Schedule Exam
        </Button>
      </DialogTrigger>
      <DialogContent sx={{ maxWidth: "lg" }}>
        <DialogHeader>
          <DialogTitle>Schedule Exam</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <Box
            component="form"
            onSubmit={(e) => { void form.handleSubmit(handleSubmit)(e); }}
            sx={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
            <FormField
              control={form.control}
              name="course_offering_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Course Offering</FormLabel>
                  {offerings.length > 0 ? (
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select course offering" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {offerings.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            {o.course_id
                              ? `${o.course_id} (${o.id.slice(0, 8)})`
                              : o.id}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <FormControl>
                      <Input placeholder="Course offering UUID" {...field} />
                    </FormControl>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="exam_venue_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Venue (Optional)</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select venue" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NO_VENUE}>No venue</SelectItem>
                      {venues.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.venue_name || v.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {venues.length === 0 && (
                    <FormDescription>
                      No venues found. Create venues first to assign one.
                    </FormDescription>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="exam_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Exam Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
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
                name="start_time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Time</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Time</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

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
              <Button type="submit" disabled={createEntry.isPending}>
                {createEntry.isPending ? "Scheduling..." : "Schedule Exam"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
