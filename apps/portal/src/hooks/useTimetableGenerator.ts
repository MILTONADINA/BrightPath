/**
 * Timetable Generator Hooks
 *
 * Provides hooks for automated timetable generation and validation.
 * Uses the timetable generator algorithm to schedule classes with conflict detection.
 *
 * Best Practices:
 * - All database operations abstracted to API layer
 * - Validation performed before database insert
 * - Proper error handling with toast notifications
 */

import { useMutation } from "@tanstack/react-query";
import {
  generateTimetableLegacy,
  generateDefaultSlots,
  validateTimetable,
  type ScheduledSlot,
} from "@/lib/timetable-generator";
import { toast } from "sonner";
import * as timetableApi from "@/lib/api/timetable";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// ============================================
// Types
// ============================================

interface GenerateTimetableParams {
  timetableId: string;
  classAssignments: Array<{
    classId: string;
    subjectId: string;
    teacherId: string;
    room?: string;
  }>;
}

// ============================================
// Generate Timetable Hook
// ============================================

export function useGenerateTimetable() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      timetableId,
      classAssignments,
    }: GenerateTimetableParams) => {
      if (!timetableId.trim()) {
        throw new Error("A timetable ID is required");
      }
      if (classAssignments.length === 0) {
        throw new Error("No schedulable class assignments are available");
      }
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("Not authenticated");
      }

      // Authorization check
      await requirePermission(profile.id, "create", "timetables");

      // Generate default time slots
      const availableSlots = generateDefaultSlots();

      // Generate timetable using algorithm
      const schedule = await generateTimetableLegacy({
        termId: timetableId,
        classAssignments: classAssignments.map((ca) => ({
          ...ca,
          courseId: ca.subjectId,
        })),
        availableSlots,
      });
      if (schedule.length === 0) {
        throw new Error("The generator produced no timetable entries");
      }

      // Validate generated timetable before saving
      const validation = validateTimetable(schedule);
      if (!validation.valid) {
        throw new Error(
          `Generated timetable has conflicts: ${validation.conflicts.join(", ")}`
        );
      }

      // Convert to database format
      const entriesToInsert = schedule.map((slot, index) => ({
        timetable_id: timetableId,
        class_section_id: slot.assignment.classId,
        subject_id: slot.assignment.courseId,
        teacher_id: slot.assignment.teacherId,
        room: slot.assignment.room || null,
        // Pass the raw day number; bulkCreateTimetableEntries' typeof==='number'
        // guard maps 1→monday … 5→friday (stringifying gave "1", not a day name).
        day_of_week: slot.dayOfWeek,
        period_number: index + 1,
        start_time: slot.startTime,
        end_time: slot.endTime,
      }));

      // Bulk create using API
      const persistedEntries = await timetableApi.bulkCreateTimetableEntries(
        entriesToInsert,
        profile.tenant_id
      );
      if (!Array.isArray(persistedEntries) || persistedEntries.length !== entriesToInsert.length) {
        throw new Error("The generated timetable was not fully persisted");
      }

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "timetable.generated",
        entityType: "timetable",
        entityId: timetableId,
        details: { entriesCount: entriesToInsert.length, classAssignmentsCount: classAssignments.length },
      });

      return schedule;
    },
    onSuccess: () => {
      toast.success("Timetable generated successfully");
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Failed to generate timetable";
      toast.error(message);
    },
  });
}

// ============================================
// Validate Timetable Hook
// ============================================

export function useValidateTimetable() {
  return useMutation({
    mutationFn: async (timetableId: string) => {
      // Fetch existing entries using API
      const entries = await timetableApi.fetchTimetableEntries({});

      // Filter to specific timetable
      const timetableEntries = entries.filter(
        (e) => e.timetable_id === timetableId
      );

      // Convert to ScheduledSlot format for validation
      // Note: ScheduledSlot expects dayOfWeek as number but we store as string
      const scheduledSlots = timetableEntries.map((entry) => ({
        dayOfWeek: entry.day_of_week as unknown as number, // Type assertion for legacy compatibility
        startTime: entry.start_time,
        endTime: entry.end_time,
        assignment: {
          classId: entry.class_section_id,
          courseId: entry.subject_id,
          teacherId: entry.teacher_id || "",
          room: entry.room || undefined,
        },
      })) as ScheduledSlot[];

      // Validate for conflicts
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
