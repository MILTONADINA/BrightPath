/**
 * React Query Hooks for Behavior, Exams, and Health - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { createHouse, fetchHouses, awardHousePoints, getHousePointsLeaderboard, createBehaviorIncident, updateIncidentStatus, fetchBehaviorIncidents, createDisciplineAction, getStudentBehaviorSummary } from '@/lib/api/behavior';
import { createExamSession, publishExamSession, fetchExamSessions, createExamTimetableEntry, fetchExamTimetable, generateExamSeating, fetchExamSeating, getStudentExamSeating, assignInvigilator, fetchInvigilatorAssignments, getStaffInvigilationSchedule, getExamStatistics } from '@/lib/api/exams';
import { recordClinicVisit, fetchClinicVisits, getStudentClinicHistory, getClinicStatistics, recordImmunization, verifyImmunization, fetchImmunizationRecords, getUpcomingVaccinations, getImmunizationCoverage, getStudentHealthProfile } from '@/lib/api/health';
import type * as _BehaviorTypes from '@/lib/api/behavior';
import type * as ExamTypes from '@/lib/api/exams';
import type * as _HealthTypes from '@/lib/api/health';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { toast } from 'sonner';

type BehaviorIncidentParams = Record<string, string | boolean | undefined>;
type IncidentStatus = _BehaviorTypes.BehaviorIncident['status'];
type ExamSessionInput = Omit<ExamTypes.ExamSession, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'created_by'>;
type ClinicVisitParams = Record<string, string | boolean | undefined>;

// ============= BEHAVIOR & HOUSES HOOKS =============
export const behaviorKeys = { all: ['behavior'] as const, houses: (orgId?: string) => [...behaviorKeys.all, 'houses', orgId] as const, houseLeaderboard: (yearId?: string) => [...behaviorKeys.all, 'leaderboard', yearId] as const, incidents: (params: BehaviorIncidentParams) => [...behaviorKeys.all, 'incidents', params] as const, incidentSummary: (studentId: string) => [...behaviorKeys.all, 'summary', studentId] as const };
export function useHouses(organizationId?: string) {
  const { profile, isLoading } = useAuth();
  const resolvedOrganizationId =
    organizationId ?? profile?.organization_id ?? profile?.school_id;
  return useQuery({
    queryKey: behaviorKeys.houses(resolvedOrganizationId),
    queryFn: () => {
      if (!resolvedOrganizationId) throw new Error('School context is required');
      return fetchHouses(resolvedOrganizationId);
    },
    enabled: !isLoading,
  });
}
export function useHouseLeaderboard(academicYearId?: string) { return useQuery({ queryKey: behaviorKeys.houseLeaderboard(academicYearId), queryFn: () => getHousePointsLeaderboard(academicYearId) }); }
export function useBehaviorIncidents(params: BehaviorIncidentParams = {}) { return useQuery({ queryKey: behaviorKeys.incidents(params), queryFn: () => fetchBehaviorIncidents(params) }); }
export function useStudentBehaviorSummary(studentId: string) { return useQuery({ queryKey: behaviorKeys.incidentSummary(studentId), queryFn: () => getStudentBehaviorSummary(studentId), enabled: !!studentId }); }

export function useCreateHouse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (house: Parameters<typeof createHouse>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "houses");
      const result = await createHouse(house);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "house.created", entityType: "house", entityId: result?.id, details: { name: house.name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: behaviorKeys.all }); },
    // Both house screens previously swallowed create failures, leaving the dialog as the only signal.
    onError: (error: Error) => { toast.error(error.message || 'Failed to create house'); },
  });
}

export function useAwardHousePoints() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (award: Parameters<typeof awardHousePoints>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "house_points");
      const result = await awardHousePoints(award);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "house_points.awarded", entityType: "house_points", entityId: result?.id, details: { houseId: award.house_id, points: award.points } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: behaviorKeys.all }); },
    // Award failures were rejected from mutateAsync with no user-visible feedback.
    onError: (error: Error) => { toast.error(error.message || 'Failed to award house points'); },
  });
}

export function useCreateBehaviorIncident() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (incident: Parameters<typeof createBehaviorIncident>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "behavior_incidents");
      const result = await createBehaviorIncident(incident);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "behavior_incident.created", entityType: "behavior_incident", entityId: result?.id, details: { studentId: incident.student_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: behaviorKeys.all }); },
  });
}

export function useUpdateIncidentStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: IncidentStatus }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "behavior_incidents", id);
      const result = await updateIncidentStatus(id, status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "behavior_incident.status_updated", entityType: "behavior_incident", entityId: id, details: { status } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: behaviorKeys.all }); },
  });
}

export function useCreateDisciplineAction() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (action: Parameters<typeof createDisciplineAction>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "discipline_actions");
      const result = await createDisciplineAction(action);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "discipline_action.created", entityType: "discipline_action", entityId: result?.id, details: { incidentId: action.incident_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: behaviorKeys.all }); },
  });
}

// ============= EXAM HOOKS =============
export const examKeys = { all: ['exams'] as const, sessions: (yearId?: string) => [...examKeys.all, 'sessions', yearId] as const, session: (id: string) => [...examKeys.all, 'session', id] as const, timetable: (sessionId: string) => [...examKeys.all, 'timetable', sessionId] as const, seating: (entryId: string) => [...examKeys.all, 'seating', entryId] as const, studentSeating: (studentId: string, sessionId: string) => [...examKeys.all, 'student-seating', studentId, sessionId] as const, invigilators: (entryId: string) => [...examKeys.all, 'invigilators', entryId] as const, staffSchedule: (staffId: string, sessionId: string) => [...examKeys.all, 'staff-schedule', staffId, sessionId] as const, stats: (sessionId: string) => [...examKeys.all, 'stats', sessionId] as const };
export function useExamSessions(academicYearId?: string) { return useQuery({ queryKey: examKeys.sessions(academicYearId), queryFn: () => fetchExamSessions(academicYearId) }); }
export function useExamTimetable(examSessionId: string) { return useQuery({ queryKey: examKeys.timetable(examSessionId), queryFn: () => fetchExamTimetable(examSessionId), enabled: !!examSessionId }); }
export function useExamSeating(examTimetableEntryId: string) { return useQuery({ queryKey: examKeys.seating(examTimetableEntryId), queryFn: () => fetchExamSeating(examTimetableEntryId), enabled: !!examTimetableEntryId }); }
export function useStudentExamSeating(studentId: string, examSessionId: string) { return useQuery({ queryKey: examKeys.studentSeating(studentId, examSessionId), queryFn: () => getStudentExamSeating(studentId, examSessionId), enabled: !!studentId && !!examSessionId }); }
export function useInvigilatorAssignments(examTimetableEntryId: string) { return useQuery({ queryKey: examKeys.invigilators(examTimetableEntryId), queryFn: () => fetchInvigilatorAssignments(examTimetableEntryId), enabled: !!examTimetableEntryId }); }
export function useStaffInvigilationSchedule(staffId: string, examSessionId: string) { return useQuery({ queryKey: examKeys.staffSchedule(staffId, examSessionId), queryFn: () => getStaffInvigilationSchedule(staffId, examSessionId), enabled: !!staffId && !!examSessionId }); }
export function useExamStatistics(examSessionId: string) { return useQuery({ queryKey: examKeys.stats(examSessionId), queryFn: () => getExamStatistics(examSessionId), enabled: !!examSessionId }); }

export function useCreateExamSession() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: ExamSessionInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_sessions");
      const result = await createExamSession({ ...input, created_by: user?.id || '' });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_session.created", entityType: "exam_session", entityId: result?.id, details: { name: input.session_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: examKeys.all }); },
  });
}

export function usePublishExamSession() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "exam_sessions", id);
      const result = await publishExamSession(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_session.published", entityType: "exam_session", entityId: id, details: { published: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: examKeys.all }); },
  });
}

export function useCreateExamTimetableEntry() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (entry: Parameters<typeof createExamTimetableEntry>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_timetable");
      const result = await createExamTimetableEntry(entry);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_timetable_entry.created", entityType: "exam_timetable_entry", entityId: result?.id, details: { examSessionId: entry.exam_session_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: examKeys.all }); },
  });
}

export function useGenerateExamSeating() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (params: Parameters<typeof generateExamSeating>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_seating");
      const result = await generateExamSeating(params);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_seating.generated", entityType: "exam_seating", details: { entryId: params.exam_timetable_entry_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: examKeys.all }); },
  });
}

export function useAssignInvigilator() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (assignment: Parameters<typeof assignInvigilator>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "invigilator_assignments");
      const result = await assignInvigilator(assignment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invigilator.assigned", entityType: "invigilator_assignment", entityId: result?.id, details: { staffId: assignment.staff_id, entryId: assignment.exam_timetable_entry_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: examKeys.all }); },
  });
}

// ============= HEALTH HOOKS =============
export const healthKeys = { all: ['health'] as const, clinicVisits: (params: ClinicVisitParams) => [...healthKeys.all, 'clinic', params] as const, studentHistory: (studentId: string) => [...healthKeys.all, 'history', studentId] as const, clinicStats: (start?: string, end?: string) => [...healthKeys.all, 'clinic-stats', start, end] as const, immunizations: (studentId: string) => [...healthKeys.all, 'immunizations', studentId] as const, upcomingVaccinations: (days: number) => [...healthKeys.all, 'upcoming-vaccines', days] as const, coverage: (vaccines?: string[]) => [...healthKeys.all, 'coverage', vaccines] as const, healthProfile: (studentId: string) => [...healthKeys.all, 'profile', studentId] as const };
export function useClinicVisits(params: ClinicVisitParams = {}) { return useQuery({ queryKey: healthKeys.clinicVisits(params), queryFn: () => fetchClinicVisits(params) }); }
export function useStudentClinicHistory(studentId: string) { return useQuery({ queryKey: healthKeys.studentHistory(studentId), queryFn: () => getStudentClinicHistory(studentId), enabled: !!studentId }); }
export function useClinicStatistics(startDate?: string, endDate?: string) { return useQuery({ queryKey: healthKeys.clinicStats(startDate, endDate), queryFn: () => getClinicStatistics(startDate, endDate) }); }
export function useImmunizationRecords(studentId: string) { return useQuery({ queryKey: healthKeys.immunizations(studentId), queryFn: () => fetchImmunizationRecords(studentId), enabled: !!studentId }); }
export function useUpcomingVaccinations(daysAhead = 30) { return useQuery({ queryKey: healthKeys.upcomingVaccinations(daysAhead), queryFn: () => getUpcomingVaccinations(daysAhead) }); }
export function useImmunizationCoverage(vaccineNames?: string[]) { return useQuery({ queryKey: healthKeys.coverage(vaccineNames), queryFn: () => getImmunizationCoverage(vaccineNames) }); }
export function useStudentHealthProfile(studentId: string) { return useQuery({ queryKey: healthKeys.healthProfile(studentId), queryFn: () => getStudentHealthProfile(studentId), enabled: !!studentId }); }

export function useRecordClinicVisit() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (visit: Parameters<typeof recordClinicVisit>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "clinic_visits");
      const result = await recordClinicVisit(visit);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "clinic_visit.recorded", entityType: "clinic_visit", entityId: result?.id, details: { studentId: visit.student_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: healthKeys.all }); },
  });
}

export function useRecordImmunization() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (immunization: Parameters<typeof recordImmunization>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "immunization_records");
      const result = await recordImmunization(immunization);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "immunization.recorded", entityType: "immunization_record", entityId: result?.id, details: { studentId: immunization.student_id, vaccineName: immunization.vaccine_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: healthKeys.all }); },
  });
}

export function useVerifyImmunization() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "immunization_records", id);
      const result = await verifyImmunization(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "immunization.verified", entityType: "immunization_record", entityId: id, details: { verified: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: healthKeys.all }); },
  });
}
