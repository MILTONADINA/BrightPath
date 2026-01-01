/**
 * React Query Hooks for Behavior, Exams, and Health
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    // Behavior & Houses
    createHouse,
    fetchHouses,
    awardHousePoints,
    getHousePointsLeaderboard,
    createBehaviorIncident,
    updateIncidentStatus,
    fetchBehaviorIncidents,
    createDisciplineAction,
    completeDisciplineAction,
    getStudentBehaviorSummary,
} from '@/lib/api/behavior';

import {
    // Exams
    createExamSession,
    updateExamSession,
    publishExamSession,
    fetchExamSessions,
    createExamTimetableEntry,
    fetchExamTimetable,
    generateExamSeating,
    fetchExamSeating,
    getStudentExamSeating,
    assignInvigilator,
    fetchInvigilatorAssignments,
    getStaffInvigilationSchedule,
    getExamStatistics,
} from '@/lib/api/exams';

import {
    // Health
    recordClinicVisit,
    updateClinicVisit,
    fetchClinicVisits,
    getStudentClinicHistory,
    getClinicStatistics,
    recordImmunization,
    verifyImmunization,
    fetchImmunizationRecords,
    getUpcomingVaccinations,
    getImmunizationCoverage,
    getStudentHealthProfile,
} from '@/lib/api/health';
import type * as BehaviorTypes from '@/lib/api/behavior';
import type * as ExamTypes from '@/lib/api/exams';
import type * as HealthTypes from '@/lib/api/health';

type BehaviorIncidentParams = Record<string, string | boolean | undefined>;
type IncidentStatus = 'pending' | 'investigating' | 'resolved' | 'dismissed';
type ExamSessionInput = Omit<ExamTypes.ExamSession, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'created_by'>;
type ClinicVisitParams = Record<string, string | boolean | undefined>;

// ============= BEHAVIOR & HOUSES HOOKS =============

export const behaviorKeys = {
    all: ['behavior'] as const,
    houses: (orgId?: string) => [...behaviorKeys.all, 'houses', orgId] as const,
    houseLeaderboard: (yearId?: string) => [...behaviorKeys.all, 'leaderboard', yearId] as const,
    incidents: (params: BehaviorIncidentParams) => [...behaviorKeys.all, 'incidents', params] as const,
    incidentSummary: (studentId: string) => [...behaviorKeys.all, 'summary', studentId] as const,
};

export function useHouses(organizationId?: string) {
    return useQuery({
        queryKey: behaviorKeys.houses(organizationId),
        queryFn: () => fetchHouses(organizationId),
    });
}

export function useCreateHouse() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createHouse,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: behaviorKeys.all });
        },
    });
}

export function useAwardHousePoints() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: awardHousePoints,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: behaviorKeys.all });
        },
    });
}

export function useHouseLeaderboard(academicYearId?: string) {
    return useQuery({
        queryKey: behaviorKeys.houseLeaderboard(academicYearId),
        queryFn: () => getHousePointsLeaderboard(academicYearId),
    });
}

export function useBehaviorIncidents(params: BehaviorIncidentParams = {}) {
    return useQuery({
        queryKey: behaviorKeys.incidents(params),
        queryFn: () => fetchBehaviorIncidents(params),
    });
}

export function useCreateBehaviorIncident() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createBehaviorIncident,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: behaviorKeys.all });
        },
    });
}

export function useUpdateIncidentStatus() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, status }: { id: string; status: IncidentStatus }) =>
            updateIncidentStatus(id, status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: behaviorKeys.all });
        },
    });
}

export function useCreateDisciplineAction() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createDisciplineAction,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: behaviorKeys.all });
        },
    });
}

export function useStudentBehaviorSummary(studentId: string) {
    return useQuery({
        queryKey: behaviorKeys.incidentSummary(studentId),
        queryFn: () => getStudentBehaviorSummary(studentId),
        enabled: !!studentId,
    });
}

// ============= EXAM HOOKS =============

export const examKeys = {
    all: ['exams'] as const,
    sessions: (orgId?: string, yearId?: string) =>
        [...examKeys.all, 'sessions', orgId, yearId] as const,
    session: (id: string) => [...examKeys.all, 'session', id] as const,
    timetable: (sessionId: string) => [...examKeys.all, 'timetable', sessionId] as const,
    seating: (entryId: string) => [...examKeys.all, 'seating', entryId] as const,
    studentSeating: (studentId: string, sessionId: string) =>
        [...examKeys.all, 'student-seating', studentId, sessionId] as const,
    invigilators: (entryId: string) => [...examKeys.all, 'invigilators', entryId] as const,
    staffSchedule: (staffId: string, sessionId: string) =>
        [...examKeys.all, 'staff-schedule', staffId, sessionId] as const,
    stats: (sessionId: string) => [...examKeys.all, 'stats', sessionId] as const,
};

export function useExamSessions(organizationId?: string, academicYearId?: string) {
    return useQuery({
        queryKey: examKeys.sessions(organizationId, academicYearId),
        queryFn: () => fetchExamSessions(organizationId, academicYearId),
    });
}

export function useCreateExamSession() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: ExamSessionInput) => createExamSession({ ...input, created_by: user?.id || '' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: examKeys.all });
        },
    });
}

export function usePublishExamSession() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: publishExamSession,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: examKeys.all });
        },
    });
}

export function useExamTimetable(examSessionId: string) {
    return useQuery({
        queryKey: examKeys.timetable(examSessionId),
        queryFn: () => fetchExamTimetable(examSessionId),
        enabled: !!examSessionId,
    });
}

export function useCreateExamTimetableEntry() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createExamTimetableEntry,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: examKeys.all });
        },
    });
}

export function useGenerateExamSeating() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: generateExamSeating,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: examKeys.all });
        },
    });
}

export function useExamSeating(examTimetableEntryId: string) {
    return useQuery({
        queryKey: examKeys.seating(examTimetableEntryId),
        queryFn: () => fetchExamSeating(examTimetableEntryId),
        enabled: !!examTimetableEntryId,
    });
}

export function useStudentExamSeating(studentId: string, examSessionId: string) {
    return useQuery({
        queryKey: examKeys.studentSeating(studentId, examSessionId),
        queryFn: () => getStudentExamSeating(studentId, examSessionId),
        enabled: !!studentId && !!examSessionId,
    });
}

export function useAssignInvigilator() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: assignInvigilator,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: examKeys.all });
        },
    });
}

export function useInvigilatorAssignments(examTimetableEntryId: string) {
    return useQuery({
        queryKey: examKeys.invigilators(examTimetableEntryId),
        queryFn: () => fetchInvigilatorAssignments(examTimetableEntryId),
        enabled: !!examTimetableEntryId,
    });
}

export function useStaffInvigilationSchedule(staffId: string, examSessionId: string) {
    return useQuery({
        queryKey: examKeys.staffSchedule(staffId, examSessionId),
        queryFn: () => getStaffInvigilationSchedule(staffId, examSessionId),
        enabled: !!staffId && !!examSessionId,
    });
}

export function useExamStatistics(examSessionId: string) {
    return useQuery({
        queryKey: examKeys.stats(examSessionId),
        queryFn: () => getExamStatistics(examSessionId),
        enabled: !!examSessionId,
    });
}

// ============= HEALTH HOOKS =============

export const healthKeys = {
    all: ['health'] as const,
    clinicVisits: (params: ClinicVisitParams) => [...healthKeys.all, 'clinic', params] as const,
    studentHistory: (studentId: string) => [...healthKeys.all, 'history', studentId] as const,
    clinicStats: (start?: string, end?: string) =>
        [...healthKeys.all, 'clinic-stats', start, end] as const,
    immunizations: (studentId: string) => [...healthKeys.all, 'immunizations', studentId] as const,
    upcomingVaccinations: (days: number) =>
        [...healthKeys.all, 'upcoming-vaccines', days] as const,
    coverage: (vaccines?: string[]) => [...healthKeys.all, 'coverage', vaccines] as const,
    healthProfile: (studentId: string) => [...healthKeys.all, 'profile', studentId] as const,
};

export function useClinicVisits(params: ClinicVisitParams = {}) {
    return useQuery({
        queryKey: healthKeys.clinicVisits(params),
        queryFn: () => fetchClinicVisits(params),
    });
}

export function useRecordClinicVisit() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: recordClinicVisit,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: healthKeys.all });
        },
    });
}

export function useStudentClinicHistory(studentId: string) {
    return useQuery({
        queryKey: healthKeys.studentHistory(studentId),
        queryFn: () => getStudentClinicHistory(studentId),
        enabled: !!studentId,
    });
}

export function useClinicStatistics(startDate?: string, endDate?: string) {
    return useQuery({
        queryKey: healthKeys.clinicStats(startDate, endDate),
        queryFn: () => getClinicStatistics(startDate, endDate),
    });
}

export function useRecordImmunization() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: recordImmunization,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: healthKeys.all });
        },
    });
}

export function useVerifyImmunization() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: verifyImmunization,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: healthKeys.all });
        },
    });
}

export function useImmunizationRecords(studentId: string) {
    return useQuery({
        queryKey: healthKeys.immunizations(studentId),
        queryFn: () => fetchImmunizationRecords(studentId),
        enabled: !!studentId,
    });
}

export function useUpcomingVaccinations(daysAhead = 30) {
    return useQuery({
        queryKey: healthKeys.upcomingVaccinations(daysAhead),
        queryFn: () => getUpcomingVaccinations(daysAhead),
    });
}

export function useImmunizationCoverage(vaccineNames?: string[]) {
    return useQuery({
        queryKey: healthKeys.coverage(vaccineNames),
        queryFn: () => getImmunizationCoverage(vaccineNames),
    });
}

export function useStudentHealthProfile(studentId: string) {
    return useQuery({
        queryKey: healthKeys.healthProfile(studentId),
        queryFn: () => getStudentHealthProfile(studentId),
        enabled: !!studentId,
    });
}
