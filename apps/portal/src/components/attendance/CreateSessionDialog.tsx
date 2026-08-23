import Box from "@mui/material/Box";
import { useForm } from "react-hook-form";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { toast } from "sonner";
import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import {
  localDateToCalendarDay,
  tenantTodayAsLocalDate,
} from "@/lib/date/calendar-day-value";
import {
  fetchClassSectionsForAttendance,
  fetchCoursesForAttendance,
  createAttendanceSession,
  type ClassSectionItem,
  type CourseItem,
} from "@/lib/api/attendance";

const sessionSchema = z.object({
  class_section_id: z.string().min(1, "Class is required"),
  course_id: z.string().optional(),
  date: z.date({ required_error: "Date is required" }),
  session_type: z.string().optional(),
});

type SessionFormData = z.infer<typeof sessionSchema>;

interface CreateSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateSessionDialog({
  open,
  onOpenChange,
}: CreateSessionDialogProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale } = useTenantConfig();

  const { data: classes } = useQuery({
    queryKey: ["class-sections-list"],
    queryFn: () => fetchClassSectionsForAttendance(),
    enabled: open,
  });

  const { data: courses } = useQuery({
    queryKey: ["courses-list"],
    queryFn: () => fetchCoursesForAttendance(),
    enabled: open,
  });

  const form = useForm<SessionFormData>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      class_section_id: "",
      course_id: "",
      // INV-TIME-001: the SCHOOL's today, not the submitting device's. See
      // lib/date/calendar-day-value.ts — `new Date()` here dated a Nairobi
      // school's session to yesterday whenever it was still yesterday in the
      // administrator's own zone, and the backend guard only rejects the
      // future, so that day was accepted and teachers found no session for
      // today while a closed register re-opened for edit.
      date: tenantTodayAsLocalDate(locale.timezone),
      session_type: "morning",
    },
  });

  // The tenant day the dialog opened on. Re-seeded each time it is opened (and
  // when tenant config resolves the real zone) so a tab left open across
  // midnight cannot submit yesterday's date as "today".
  useEffect(() => {
    if (open) form.setValue("date", tenantTodayAsLocalDate(locale.timezone));
  }, [open, locale.timezone, form]);

  const createSessionMutation = useMutation({
    mutationFn: async (data: SessionFormData) => {
      return createAttendanceSession({
        class_section_id: data.class_section_id,
        course_id: data.course_id || null,
        // The day the human pointed at, read in their own zone — a picker's
        // Date is local midnight of that day.
        date: localDateToCalendarDay(data.date),
        session_type: data.session_type || "morning",
      });
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ["attendance-sessions"] });
      toast.success("Session created successfully");
      form.reset();
      onOpenChange(false);
      // Treat an id-less response as a malformed success; never route to
      // /attendance/mark/undefined.
      if (session?.id) {
        navigate(`/attendance/mark/${session.id}`);
      }
    },
    onError: (error: unknown) => {
      toast.error(
        (error instanceof Error ? error.message : String(error)) ||
        "Failed to create session"
      );
    },
  });

  const onSubmit = (data: SessionFormData) => {
    createSessionMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'md' }}>
        <DialogHeader>
          <DialogTitle>Create Attendance Session</DialogTitle>
          <DialogDescription>
            Set up a new attendance session for marking
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <FormField
              control={form.control}
              name="class_section_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Class</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select class" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {classes?.map((cls: ClassSectionItem) => (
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
                  <FormLabel>Course (Optional)</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select course" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="">General</SelectItem>
                      {courses?.map((course: CourseItem) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name}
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
                <FormItem sx={{ display: 'flex', flexDirection: 'column' }}>
                  <FormLabel>Date</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          sx={{ pl: 1.5, justifyContent: 'flex-start', fontWeight: 'normal', ...((!field.value) && { color: 'text.secondary' }) }}
                        >
                          {field.value ? (
                            format(field.value, "PPP")
                          ) : (
                            <span>Pick a date</span>
                          )}
                          <CalendarTodayIcon sx={{ ml: 'auto', height: 16, width: 16, opacity: 0.5 }} />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        initialFocus
                        sx={{ pointerEvents: 'auto' }}
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="session_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Session Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="morning">Morning</SelectItem>
                      <SelectItem value="afternoon">Afternoon</SelectItem>
                      <SelectItem value="full-day">Full Day</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, pt: 2 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createSessionMutation.isPending}>
                {createSessionMutation.isPending
                  ? "Creating..."
                  : "Create & Mark Attendance"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
