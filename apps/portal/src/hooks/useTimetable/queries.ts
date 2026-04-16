/**
 * Timetable - queries and available slots
 */

import { useQuery } from "@tanstack/react-query";
import * as timetableApi from "@/lib/api/timetable";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type {
  TimetableEntryWithDetails,
  TimetableEntryFormData,
  ConflictCheckInput,
  AvailableSlot,
} from "@/lib/api/timetable";

// Re-export constants and utilities from API
export {
  DAYS_OF_WEEK,
  PERIOD_OPTIONS,
  STANDARD_PERIODS,
  dayNumberToName,
  dayNameToNumber,
} from "@/lib/api/timetable";

// Backward compatibility aliases
export type TimetableSlotWithDetails = timetableApi.TimetableEntryWithDetails;
export type TimetableSlotFormData = timetableApi.TimetableEntryFormData;

// Extended types for queries with relations
export interface ClassBasic {
  id: string;
  name: string;
  grade_levels?: {
    name: string;
  } | null;
}

export interface SubjectBasic {
  id: string;
  name: string;
  code: string;
}

export interface ProfileBasic {
  id: string;
  full_name: string;
  email: string;
}

export function useTimetableSlots(
  classId?: string,
  teacherId?: string,
  dayOfWeek?: string | number
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["timetable_entries", profile?.tenant_id, classId, teacherId, dayOfWeek],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return timetableApi.fetchTimetableEntries({
        classId,
        teacherId,
        dayOfWeek,
      });
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useClassTimetable(classId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_timetable", classId, profile?.tenant_id],
    queryFn: async () => {
      if (!classId || !profile?.tenant_id) return [];
      return timetableApi.fetchClassTimetable(classId);
    },
    enabled: !!classId && !!profile?.tenant_id,
  });
}

export function useTeacherTimetable(userId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher_timetable", userId, profile?.tenant_id],
    queryFn: async () => {
      if (!userId || !profile?.tenant_id) return [];
      return timetableApi.fetchTeacherTimetable(userId);
    },
    enabled: !!userId && !!profile?.tenant_id,
  });
}

export function useStudentTimetable(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_timetable", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      const classSectionId = await timetableApi.getStudentClassSectionId(
        studentId,
        profile.tenant_id
      );

      if (!classSectionId) return [];

      return timetableApi.fetchClassTimetable(classSectionId);
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

export function useAvailableSlots(
  classId: string,
  teacherId: string,
  dayOfWeek: string | number,
  _date?: string // Kept for backward compatibility
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_slots", classId, teacherId, dayOfWeek, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return timetableApi.fetchAvailableSlots(
        profile.tenant_id,
        classId,
        teacherId,
        dayOfWeek
      );
    },
    enabled: !!classId && !!teacherId && !!dayOfWeek && !!profile?.tenant_id,
  });
}
