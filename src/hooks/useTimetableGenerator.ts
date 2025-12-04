import { useMutation } from "@tanstack/react-query";
import { generateTimetableLegacy, generateDefaultSlots, validateTimetable, type ScheduledSlot } from "@/lib/timetable-generator";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface GenerateTimetableParams {
  termId: string;
  classAssignments: Array<{
    classId: string;
    courseId: string;
    teacherId: string;
    room?: string;
  }>;
}

export function useGenerateTimetable() {
  return useMutation({
    mutationFn: async ({ termId, classAssignments }: GenerateTimetableParams) => {
      // Generate default time slots
      const availableSlots = generateDefaultSlots();

      // Generate timetable
      const schedule = await generateTimetableLegacy({
        termId,
        classAssignments,
        availableSlots,
      });

      // Validate generated timetable
      const validation = validateTimetable(schedule);
      if (!validation.valid) {
        throw new Error(`Generated timetable has conflicts: ${validation.conflicts.join(", ")}`);
      }

      // Save to database
      const slotsToInsert = schedule.map((slot) => ({
        term_id: termId,
        class_section_id: slot.assignment.classId,
        course_id: slot.assignment.courseId,
        teacher_id: slot.assignment.teacherId,
        room: slot.assignment.room,
        day_of_week: slot.dayOfWeek,
        start_time: slot.startTime,
        end_time: slot.endTime,
      }));

      const { error } = await supabase
        .from("timetable_slots")
        .insert(slotsToInsert);

      if (error) throw error;

      return schedule;
    },
    onSuccess: () => {
      toast.success("Timetable generated successfully");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to generate timetable";
      toast.error(message);
    },
  });
}

export function useValidateTimetable() {
  return useMutation({
    mutationFn: async (termId: string) => {
      // Fetch existing slots
      const { data: slots, error } = await supabase
        .from("timetable_slots")
        .select(`
          id,
          class_section_id,
          course_id,
          teacher_id,
          room,
          day_of_week,
          start_time,
          end_time,
          term_id,
          created_at
        `)
        .eq("term_id", termId)
        .limit(1000);

      if (error) throw error;

      // Convert to ScheduledSlot format
      const scheduledSlots: ScheduledSlot[] = slots.map((slot) => ({
        dayOfWeek: slot.day_of_week,
        startTime: slot.start_time,
        endTime: slot.end_time,
        assignment: {
          classId: slot.class_section_id,
          courseId: slot.course_id,
          teacherId: slot.teacher_id,
          room: slot.room,
        },
      }));

      // Validate
      const validation = validateTimetable(scheduledSlots);

      if (validation.valid) {
        toast.success("Timetable is valid with no conflicts");
      } else {
        toast.error(`Found ${validation.conflicts.length} conflict(s)`, {
          description: validation.conflicts.slice(0, 3).join("\n"),
        });
      }

      return validation;
    },
  });
}
