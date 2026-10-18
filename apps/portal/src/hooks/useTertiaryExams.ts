/**
 * Tertiary Exam Management Hooks - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as tertiaryExamsApi from '@/lib/api/tertiary-exams';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { ExamPeriodInput, ExamRegistrationInput, ExamTimetableInput, ExamVenueInput, InvigilatorInput } from '@/lib/api/tertiary-exams';

// EXAM PERIODS
export const useExamPeriods = (semesterId?: string) => {
  return useQuery({ queryKey: ['exam-periods', semesterId], queryFn: async () => tertiaryExamsApi.fetchExamPeriods(semesterId) });
};

export const useCreateExamPeriod = () => {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (period: tertiaryExamsApi.ExamPeriodInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_periods");
      const result = await tertiaryExamsApi.createExamPeriod(period);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_period.created", entityType: "exam_period", entityId: result?.id, details: { name: period.name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exam-periods'] }); toast.success('Exam period created'); },
  });
};

// STUDENT EXAM REGISTRATIONS
export const useExamRegistrations = (examPeriodId?: string, studentId?: string) => {
  return useQuery({ queryKey: ['exam-registrations', examPeriodId, studentId], queryFn: async () => tertiaryExamsApi.fetchExamRegistrations(examPeriodId, studentId) });
};

export const useRegisterForExam = () => {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (registration: tertiaryExamsApi.ExamRegistrationInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_registrations");
      const result = await tertiaryExamsApi.registerForExam(registration);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam.registered", entityType: "exam_registration", entityId: result?.id, details: { studentId: registration.student_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exam-registrations'] }); toast.success('Registered for exam'); },
  });
};

// EXAM TIMETABLE
export const useTertiaryExamTimetable = (examPeriodId?: string) => {
  return useQuery({ queryKey: ['tertiary-exam-timetable', examPeriodId], queryFn: async () => tertiaryExamsApi.fetchTertiaryExamTimetable(examPeriodId) });
};

export const useCreateExamTimetableEntry = () => {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (entry: tertiaryExamsApi.ExamTimetableInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_timetables");
      const result = await tertiaryExamsApi.createExamTimetableEntry(entry);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_timetable.created", entityType: "exam_timetable", entityId: result?.id, details: { courseId: entry.course_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['tertiary-exam-timetable'] }); toast.success('Exam scheduled'); },
  });
};

// EXAM VENUES
export const useExamVenues = () => {
  return useQuery({ queryKey: ['exam-venues'], queryFn: async () => tertiaryExamsApi.fetchExamVenues() });
};

export const useCreateExamVenue = () => {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (venue: tertiaryExamsApi.ExamVenueInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_venues");
      const result = await tertiaryExamsApi.createExamVenue(venue);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_venue.created", entityType: "exam_venue", entityId: result?.id, details: { name: venue.venue_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exam-venues'] }); toast.success('Exam venue created'); },
  });
};

// EXAM INVIGILATORS
export const useExamInvigilators = (timetableId?: string) => {
  return useQuery({ queryKey: ['exam-invigilators', timetableId], queryFn: async () => tertiaryExamsApi.fetchExamInvigilators(timetableId) });
};

export const useAssignInvigilator = () => {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignment: tertiaryExamsApi.InvigilatorInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_invigilators");
      const result = await tertiaryExamsApi.assignInvigilator(assignment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invigilator.assigned", entityType: "exam_invigilator", entityId: result?.id, details: { staffId: assignment.staff_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exam-invigilators'] }); toast.success('Invigilator assigned'); },
  });
};
