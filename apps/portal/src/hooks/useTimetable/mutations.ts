/**
 * Timetable - mutations (create, update, delete, bulk)
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as timetableApi from "@/lib/api/timetable";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

export function useCreateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<timetableApi.TimetableEntryFormData, "tenant_id" | "id">) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_entries");

      const conflicts = await timetableApi.checkSlotConflicts({
        tenantId: profile.tenant_id,
        class_section_id: data.class_section_id,
        subject_id: data.subject_id,
        teacher_id: data.teacher_id,
        room: data.room,
        day_of_week: data.day_of_week,
        start_time: data.start_time,
        end_time: data.end_time,
      });

      if (conflicts.length > 0) {
        throw new Error(`Conflict detected: ${conflicts[0]}`);
      }

      const result = await timetableApi.createTimetableEntry(data, profile.tenant_id);

      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_timetable_entry",
        entity_type: "timetable_entry",
        entity_id: result.id,
        metadata: {
          class_section_id: data.class_section_id,
          subject_id: data.subject_id,
          day_of_week: data.day_of_week,
          description: `Timetable entry created for class ${data.class_section_id}`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["timetable_entries"] }),
        queryClient.invalidateQueries({ queryKey: ["class_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["student_timetable"] }),
      ]);
      toast.success("Timetable entry created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entry: ${error.message}`);
    },
  });
}

export function useUpdateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<timetableApi.TimetableEntryFormData> }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "timetable_entries", id);

      if (data.start_time || data.end_time || data.day_of_week || data.teacher_id || data.class_section_id) {
        const currentEntries = await timetableApi.fetchTimetableEntries({});
        const currentEntry = currentEntries.find((e) => e.id === id);

        if (currentEntry) {
          const conflicts = await timetableApi.checkSlotConflicts({
            tenantId: profile.tenant_id,
            class_section_id: data.class_section_id || currentEntry.class_section_id,
            subject_id: data.subject_id || currentEntry.subject_id,
            teacher_id: data.teacher_id || currentEntry.teacher_id,
            room: data.room ?? currentEntry.room,
            day_of_week: data.day_of_week || currentEntry.day_of_week,
            start_time: data.start_time || currentEntry.start_time,
            end_time: data.end_time || currentEntry.end_time,
            excludeEntryId: id,
          });

          if (conflicts.length > 0) {
            throw new Error(`Conflict detected: ${conflicts[0]}`);
          }
        }
      }

      const result = await timetableApi.updateTimetableEntry(id, data);

      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_timetable_entry",
        entity_type: "timetable_entry",
        entity_id: id,
        new_values: { day_of_week: data.day_of_week },
        metadata: {
          description: `Timetable entry updated`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["timetable_entries"] }),
        queryClient.invalidateQueries({ queryKey: ["class_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["student_timetable"] }),
      ]);
      toast.success("Timetable entry updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update entry: ${error.message}`);
    },
  });
}

export function useDeleteTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }
      return timetableApi.deleteTimetableEntry(id);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["timetable_entries"] }),
        queryClient.invalidateQueries({ queryKey: ["class_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["student_timetable"] }),
      ]);
      toast.success("Timetable entry deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete entry: ${error.message}`);
    },
  });
}

export function useBulkCreateTimetableSlots() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (entries: Omit<timetableApi.TimetableEntryFormData, "tenant_id" | "id">[]) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_entries");

      for (const entry of entries) {
        const conflicts = await timetableApi.checkSlotConflicts({
          tenantId: profile.tenant_id,
          class_section_id: entry.class_section_id,
          subject_id: entry.subject_id,
          teacher_id: entry.teacher_id,
          room: entry.room,
          day_of_week: entry.day_of_week,
          start_time: entry.start_time,
          end_time: entry.end_time,
        });

        if (conflicts.length > 0) {
          throw new Error(`Conflict in entry: ${conflicts[0]}`);
        }
      }

      const results = await timetableApi.bulkCreateTimetableEntries(entries, profile.tenant_id);

      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "bulk_create_timetable_entries",
        entity_type: "timetable_entry",
        metadata: {
          entry_count: results.length,
          class_ids: [...new Set(entries.map((e) => e.class_section_id))],
          description: `Bulk created ${results.length} timetable entry(ies)`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return results;
    },
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["timetable_entries"] }),
        queryClient.invalidateQueries({ queryKey: ["class_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] }),
        queryClient.invalidateQueries({ queryKey: ["student_timetable"] }),
      ]);
      toast.success(`${data.length} timetable entries created`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entries: ${error.message}`);
    },
  });
}
