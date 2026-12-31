/**
 * Timetable draft queries (feature 89). Draft caches live under their own keys and
 * are never shared with the published-timetable queries.
 */
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchTimetableOptionClasses,
  fetchTimetableOptionSubjects,
  fetchTimetableOptionTeachers,
} from '@/lib/api/scheduling/schedule-options';
import {
  fetchTimetableDraft,
  fetchTimetableDraftPeriods,
  fetchTimetableDraftRooms,
  fetchTimetableSlotOfferings,
} from './api';
import type { TimetableDraftApiError } from './errors';
import type { TimetableDraftOptions, TimetableDraftView } from './types';

export const timetableDraftKeys = {
  all: ['timetable_draft'] as const,
  draft: (tenantId: string | null | undefined, draftId: string) =>
    ['timetable_draft', tenantId ?? 'none', draftId] as const,
  periods: (tenantId: string | null | undefined) => ['timetable_draft_periods', tenantId ?? 'none'] as const,
  options: (tenantId: string | null | undefined) => ['timetable_draft_options', tenantId ?? 'none'] as const,
};

/** One draft with its latest validation report. Online-only: never cached offline. */
export function useTimetableDraft(draftId: string | null | undefined) {
  const { profile } = useAuth();
  return useQuery<TimetableDraftView, TimetableDraftApiError>({
    queryKey: timetableDraftKeys.draft(profile?.tenant_id, draftId ?? ''),
    queryFn: () => fetchTimetableDraft(draftId as string),
    enabled: Boolean(draftId && profile?.tenant_id),
    retry: false,
    gcTime: 0,
  });
}

export function useTimetableDraftPeriods() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: timetableDraftKeys.periods(profile?.tenant_id),
    queryFn: fetchTimetableDraftPeriods,
    enabled: Boolean(profile?.tenant_id),
    staleTime: 5 * 60_000,
  });
}

/** Class, subject, teacher and room choices for the slot form. */
export function useTimetableDraftOptions() {
  const { profile } = useAuth();
  return useQuery<TimetableDraftOptions>({
    queryKey: timetableDraftKeys.options(profile?.tenant_id),
    enabled: Boolean(profile?.tenant_id),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const [classes, subjects, teachers, rooms] = await Promise.all([
        fetchTimetableOptionClasses(),
        fetchTimetableOptionSubjects(),
        fetchTimetableOptionTeachers(),
        fetchTimetableDraftRooms(),
      ]);
      return {
        classes: classes.map((row) => ({
          id: row.id,
          label: row.classes?.name ? `${row.classes.name} ${row.name}` : row.name,
        })),
        subjects: subjects.map((row) => ({
          id: row.id,
          label: row.code ? `${row.name} (${row.code})` : row.name,
        })),
        teachers: teachers.map((row) => ({
          id: row.id,
          label: row.profiles?.full_name?.trim() || 'Unnamed teacher',
        })),
        rooms: rooms ?? [],
        roomsAvailable: rooms !== null,
      };
    },
  });
}

export function useTimetableSlotOfferings(classSectionId: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['timetable_slot_offerings', profile?.tenant_id ?? 'none', classSectionId],
    queryFn: () => fetchTimetableSlotOfferings(classSectionId),
    enabled: Boolean(classSectionId && profile?.tenant_id),
    retry: false,
  });
}
