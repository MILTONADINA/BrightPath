/**
 * React Query Hooks for Tertiary Education and TVET
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    fetchPrograms,
    fetchCourses,
    fetchCourseOfferings,
    enrollStudentInProgram,
    registerStudentForCourse,
    fetchStudentCourseRegistrations,
    updateCourseGrade,
    generateTranscript,
} from '@/lib/api/tertiary';
import {
    fetchCompetencyUnits,
    assessCompetency,
    fetchStudentCompetencies,
    createIndustryAttachment,
    approveIndustryAttachment,
    updateAttachmentStatus,
    gradeIndustryAttachment,
    fetchStudentAttachments,
    createLogbookEntry,
    fetchAttachmentLogbook,
    getCompetencyCompletionSummary,
    // Types
    IndustryAttachment,
    CompetencyAssessment,
    AttachmentLogbook
} from '@/lib/api/tvet';

// Interfaces for Mutation Hooks
type RegisterCourseInput = {
    studentId: string;
    courseOfferingId: string;
    enrollmentId?: string;
};

// Re-using Omit definitions to match API exactly
type AssessCompetencyInput = Omit<CompetencyAssessment, 'id' | 'tenant_id' | 'overall_result' | 'created_at' | 'updated_at'>;
type CreateLogbookInput = Omit<AttachmentLogbook, 'id' | 'tenant_id' | 'uploaded_at' | 'created_at' | 'updated_at'>;
type UpdateGradeInput = { registrationId: string; input: { grade?: string; marks?: number; grade_points?: number; status?: string } };

// Query Keys
export const tertiaryKeys = {
    all: ['tertiary'] as const,
    programs: (orgId?: string) => [...tertiaryKeys.all, 'programs', orgId] as const,
    courses: (level?: number) => [...tertiaryKeys.all, 'courses', level] as const,
    offerings: (yearId?: string, semester?: number) =>
        [...tertiaryKeys.all, 'offerings', yearId, semester] as const,
    registrations: (studentId: string, enrollmentId?: string) =>
        [...tertiaryKeys.all, 'registrations', studentId, enrollmentId] as const,
    transcript: (enrollmentId: string) => [...tertiaryKeys.all, 'transcript', enrollmentId] as const,
};

export const tvetKeys = {
    all: ['tvet'] as const,
    units: (programId: string) => [...tvetKeys.all, 'units', programId] as const,
    competencies: (studentId: string, enrollmentId?: string) =>
        [...tvetKeys.all, 'competencies', studentId, enrollmentId] as const,
    attachments: (studentId: string) => [...tvetKeys.all, 'attachments', studentId] as const,
    logbook: (attachmentId: string) => [...tvetKeys.all, 'logbook', attachmentId] as const,
    summary: (studentId: string, programId: string) =>
        [...tvetKeys.all, 'summary', studentId, programId] as const,
};

// Tertiary Hooks

export function usePrograms(organizationId?: string) {
    return useQuery({
        queryKey: tertiaryKeys.programs(organizationId),
        queryFn: () => fetchPrograms(organizationId),
    });
}

export function useCourses(level?: number) {
    return useQuery({
        queryKey: tertiaryKeys.courses(level),
        queryFn: () => fetchCourses(level),
    });
}

export function useCourseOfferings(academicYearId?: string, semester?: number) {
    return useQuery({
        queryKey: tertiaryKeys.offerings(academicYearId, semester),
        queryFn: () => fetchCourseOfferings(academicYearId, semester),
    });
}

export function useEnrollInProgram() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: enrollStudentInProgram,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: tertiaryKeys.all });
        },
    });
}

export function useRegisterForCourse() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ studentId, courseOfferingId, enrollmentId }: RegisterCourseInput) =>
            registerStudentForCourse(studentId, courseOfferingId, enrollmentId),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: tertiaryKeys.registrations(variables.studentId, variables.enrollmentId)
            });
        },
    });
}

export function useStudentCourseRegistrations(studentId: string, enrollmentId?: string) {
    return useQuery({
        queryKey: tertiaryKeys.registrations(studentId, enrollmentId),
        queryFn: () => fetchStudentCourseRegistrations(studentId, enrollmentId),
        enabled: !!studentId,
    });
}

export function useUpdateCourseGrade() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ registrationId, input }: UpdateGradeInput) => updateCourseGrade(registrationId, input),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: tertiaryKeys.all });
        },
    });
}

export function useTranscript(enrollmentId: string) {
    return useQuery({
        queryKey: tertiaryKeys.transcript(enrollmentId),
        queryFn: () => generateTranscript(enrollmentId),
        enabled: !!enrollmentId,
    });
}

// TVET Hooks

export function useCompetencyUnits(programId: string) {
    return useQuery({
        queryKey: tvetKeys.units(programId),
        queryFn: () => fetchCompetencyUnits(programId),
        enabled: !!programId,
    });
}

export function useAssessCompetency() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: AssessCompetencyInput) => assessCompetency(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: tvetKeys.all });
        },
    });
}

export function useStudentCompetencies(studentId: string, enrollmentId?: string) {
    return useQuery({
        queryKey: tvetKeys.competencies(studentId, enrollmentId),
        queryFn: () => fetchStudentCompetencies(studentId, enrollmentId),
        enabled: !!studentId,
    });
}

export function useCreateAttachment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createIndustryAttachment,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: tvetKeys.all });
        },
    });
}

export function useApproveAttachment() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (attachmentId: string) => approveIndustryAttachment(attachmentId, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: tvetKeys.all });
        },
    });
}

export function useUpdateAttachmentStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ attachmentId, status }: { attachmentId: string; status: IndustryAttachment['status'] }) => 
            updateAttachmentStatus(attachmentId, status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: tvetKeys.all });
        },
    });
}

export function useGradeAttachment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ attachmentId, scores }: { attachmentId: string; scores: { industry_supervisor_score: number; institution_assessor_score: number; } }) => 
            gradeIndustryAttachment(attachmentId, scores),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: tvetKeys.all });
        },
    });
}

export function useStudentAttachments(studentId: string) {
    return useQuery({
        queryKey: tvetKeys.attachments(studentId),
        queryFn: () => fetchStudentAttachments(studentId),
        enabled: !!studentId,
    });
}

export function useCreateLogbookEntry() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (input: CreateLogbookInput) => createLogbookEntry(input),
        onSuccess: (_, variables) => {
            // variables is CreateLogbookInput, which has attachment_id
            queryClient.invalidateQueries({ queryKey: tvetKeys.logbook(variables.attachment_id) });
        },
    });
}

export function useAttachmentLogbook(attachmentId: string) {
    return useQuery({
        queryKey: tvetKeys.logbook(attachmentId),
        queryFn: () => fetchAttachmentLogbook(attachmentId),
        enabled: !!attachmentId,
    });
}

export function useCompetencyCompletion(studentId: string, programId: string) {
    return useQuery({
        queryKey: tvetKeys.summary(studentId, programId),
        queryFn: () => getCompetencyCompletionSummary(studentId, programId),
        enabled: !!studentId && !!programId,
    });
}
