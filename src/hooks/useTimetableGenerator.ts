import { useMutation } from "@tanstack/react-query";
import { generateTimetableLegacy, generateDefaultSlots, validateTimetable, type ScheduledSlot } from "@/lib/timetable-generator";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface GenerateTimetableParams {
  timetableId: string; // Required: parent timetable
  classAssignments: Array<{
    classId: string;
    subjectId: string; // Changed from courseId
    teacherId: string; // This should be staff.id
    room?: string;
  }>;
}

export function useGenerateTimetable() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ timetableId, classAssignments }: GenerateTimetableParams) => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant ID required");
      }

      // Generate default time slots
      const availableSlots = generateDefaultSlots();

      // Generate timetable
      const schedule = await generateTimetableLegacy({
        termId: timetableId, // Use timetableId as termId for legacy compat
        classAssignments: classAssignments.map(ca => ({
          ...ca,
          courseId: ca.subjectId, // Map for legacy compat
        })),
        availableSlots,
      });

      // Validate generated timetable
      const validation = validateTimetable(schedule);
      if (!validation.valid) {
        throw new Error(`Generated timetable has conflicts: ${validation.conflicts.join(", ")}`);
      }

      // Save to database using timetable_entries
      const entriesToInsert = schedule.map((slot, index) => ({
        tenant_id: profile.tenant_id,
        timetable_id: timetableId,
        class_id: slot.assignment.classId,
        subject_id: slot.assignment.courseId, // courseId maps to subject_id
        teacher_id: slot.assignment.teacherId,
        room: slot.assignment.room || null,
        day_of_week: slot.dayOfWeek.toString().toLowerCase(),
        period_number: index + 1,
        start_time: slot.startTime,
        end_time: slot.endTime,
      }));

      const { error } = await supabase
        .from("timetable_entries")
        .insert(entriesToInsert);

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
    mutationFn: async (timetableId: string) => {
      // Fetch existing entries
      const { data: entries, error } = await supabase
        .from("timetable_entries")
        .select(`
          id,
          class_id,
          subject_id,
          teacher_id,
          room,
          day_of_week,
          period_number,
          start_time,
          end_time,
          timetable_id,
          created_at
        `)
        .eq("timetable_id", timetableId)
        .limit(1000);

      if (error) throw error;

      // Convert to ScheduledSlot format
      const scheduledSlots: ScheduledSlot[] = (entries || []).map((entry) => ({
        dayOfWeek: entry.day_of_week,
        startTime: entry.start_time as unknown as string,
        endTime: entry.end_time as unknown as string,
        assignment: {
          classId: entry.class_id,
          courseId: entry.subject_id,
          teacherId: entry.teacher_id || "",
          room: entry.room || undefined,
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
