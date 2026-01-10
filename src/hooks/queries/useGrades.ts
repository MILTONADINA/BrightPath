/**
 * React Query Hooks for Grades and Assessments
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    enterGrade,
    bulkEnterGrades,
    updateGrade,
    fetchStudentGrades,
    fetchClassGrades,
    getGradeStatistics,
    createAssessment,
    fetchAssessments,
    generateReportCard,
    fetchAssessmentById,
    updateAssessment,
    deleteAssessment,
    updateAssessmentStatus,
    fetchAssessmentGrades,
    upsertGrade,
    bulkUpsertGrades,
    verifyGrade,
    deleteGrade,
    getAssessmentStatistics,
    type EnterGradeInput,
    type Assessment,
} from '@/lib/api/grades';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// Query Keys
export const gradeKeys = {
    all: ['grades'] as const,
    studentGrades: (studentId: string, termId: string) =>
        [...gradeKeys.all, 'student', studentId, termId] as const,
    classGrades: (classId: string, subjectId: string, assessmentId: string) =>
        [...gradeKeys.all, 'class', classId, subjectId, assessmentId] as const,
    statistics: (classId: string, subjectId: string, assessmentId: string) =>
        [...gradeKeys.all, 'stats', classId, subjectId, assessmentId] as const,
    reportCard: (studentId: string, termId: string) =>
        [...gradeKeys.all, 'report', studentId, termId] as const,
    assessmentGrades: (assessmentId: string) =>
        [...gradeKeys.all, 'assessment', assessmentId] as const,
};

export const assessmentKeys = {
    all: ['assessments'] as const,
    byTerm: (termId?: string) =>
        termId ? [...assessmentKeys.all, termId] : assessmentKeys.all,
    detail: (id: string) => [...assessmentKeys.all, 'detail', id] as const,
    stats: (id: string) => [...assessmentKeys.all, 'stats', id] as const,
};

// ============================================================================
// GRADE QUERIES
// ============================================================================

export function useStudentGrades(studentId: string, termId: string) {
    return useQuery({
        queryKey: gradeKeys.studentGrades(studentId, termId),
        queryFn: () => fetchStudentGrades(studentId, termId),
        enabled: !!studentId && !!termId,
    });
}

export function useClassGrades(classId: string, subjectId: string, assessmentId: string) {
    return useQuery({
        queryKey: gradeKeys.classGrades(classId, subjectId, assessmentId),
        queryFn: () => fetchClassGrades(classId, subjectId, assessmentId),
        enabled: !!classId && !!subjectId && !!assessmentId,
    });
}

export function useGradeStatistics(classId: string, subjectId: string, assessmentId: string) {
    return useQuery({
        queryKey: gradeKeys.statistics(classId, subjectId, assessmentId),
        queryFn: () => getGradeStatistics(classId, subjectId, assessmentId),
        enabled: !!classId && !!subjectId && !!assessmentId,
    });
}

export function useReportCard(studentId: string, termId: string) {
    return useQuery({
        queryKey: gradeKeys.reportCard(studentId, termId),
        queryFn: () => generateReportCard(studentId, termId),
        enabled: !!studentId && !!termId,
    });
}

export function useAssessmentGrades(assessmentId: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: gradeKeys.assessmentGrades(assessmentId),
        queryFn: () => fetchAssessmentGrades(assessmentId, profile?.tenant_id || ''),
        enabled: !!assessmentId && !!profile?.tenant_id,
    });
}

// ============================================================================
// ASSESSMENT QUERIES
// ============================================================================

export function useAssessments(termId?: string) {
    return useQuery({
        queryKey: assessmentKeys.byTerm(termId),
        queryFn: () => fetchAssessments(termId),
    });
}

// Backward compatibility alias - general grade fetching hook
export const useGrades = useAssessments;

export function useAssessment(id: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: assessmentKeys.detail(id),
        queryFn: () => fetchAssessmentById(id, profile?.tenant_id || ''),
        enabled: !!id && !!profile?.tenant_id,
    });
}

export function useAssessmentStats(assessmentId: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: assessmentKeys.stats(assessmentId),
        queryFn: () => getAssessmentStatistics(assessmentId, profile?.tenant_id || ''),
        enabled: !!assessmentId && !!profile?.tenant_id,
    });
}

// ============================================================================
// GRADE MUTATIONS
// ============================================================================

export function useEnterGrade() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async (input: EnterGradeInput) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "create", "grades");

            const result = await enterGrade(input, user.id);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: "grade.entered",
                entityType: "grade",
                entityId: result?.id,
                details: { studentId: input.student_id, assessmentId: input.assessment_id },
            });

            return result;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: gradeKeys.studentGrades(variables.student_id, variables.term_id)
            });
            queryClient.invalidateQueries({
                queryKey: gradeKeys.classGrades(variables.class_id, variables.subject_id, variables.assessment_id)
            });
            queryClient.invalidateQueries({
                queryKey: gradeKeys.statistics(variables.class_id, variables.subject_id, variables.assessment_id)
            });
            toast.success("Grade entered successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to enter grade: ${error.message}`);
        },
    });
}

export function useBulkEnterGrades() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async (grades: EnterGradeInput[]) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "create", "grades");

            const result = await bulkEnterGrades(grades, user.id);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: "grades.bulk_entered",
                entityType: "grade",
                details: { count: grades.length },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grades entered successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to enter grades: ${error.message}`);
        },
    });
}

export function useUpdateGrade() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<EnterGradeInput> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "grades", id);

            const result = await updateGrade(id, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "grade.updated",
                entityType: "grade",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grade updated successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to update grade: ${error.message}`);
        },
    });
}

export function useUpsertGrade() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async (input: EnterGradeInput) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "create", "grades");

            const result = await upsertGrade({ ...input, tenant_id: profile.tenant_id }, user.id);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: "grade.upserted",
                entityType: "grade",
                entityId: result?.id,
                details: { studentId: input.student_id, assessmentId: input.assessment_id },
            });

            return result;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            queryClient.invalidateQueries({
                queryKey: gradeKeys.assessmentGrades(variables.assessment_id)
            });
            toast.success("Grade saved successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to save grade: ${error.message}`);
        },
    });
}

export function useBulkUpsertGrades() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async (grades: EnterGradeInput[]) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "create", "grades");

            const result = await bulkUpsertGrades(
                grades.map(g => ({ ...g, tenant_id: profile.tenant_id! })),
                user.id
            );

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: "grades.bulk_upserted",
                entityType: "grade",
                details: { count: grades.length },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grades saved successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to save grades: ${error.message}`);
        },
    });
}

export function useVerifyGrade() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async (gradeId: string) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "update", "grades", gradeId);

            const result = await verifyGrade(gradeId, profile.tenant_id, user.id);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: "grade.verified",
                entityType: "grade",
                entityId: gradeId,
                details: { verified: true },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grade verified");
        },
        onError: (error: Error) => {
            toast.error(`Failed to verify grade: ${error.message}`);
        },
    });
}

export function useDeleteGrade() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (gradeId: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "grades", gradeId);

            const result = await deleteGrade(gradeId, profile.tenant_id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "grade.deleted",
                entityType: "grade",
                entityId: gradeId,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grade deleted");
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete grade: ${error.message}`);
        },
    });
}

// ============================================================================
// ASSESSMENT MUTATIONS
// ============================================================================

export function useCreateAssessment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: Parameters<typeof createAssessment>[0]) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "assessments");

            const result = await createAssessment(input);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "assessment.created",
                entityType: "assessment",
                entityId: result?.id,
                details: { name: input.name, type: input.assessment_type },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: assessmentKeys.all });
            toast.success("Assessment created successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to create assessment: ${error.message}`);
        },
    });
}

export function useUpdateAssessment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<Assessment> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "assessments", id);

            const result = await updateAssessment(id, profile.tenant_id, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "assessment.updated",
                entityType: "assessment",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: assessmentKeys.all });
            queryClient.invalidateQueries({ queryKey: assessmentKeys.detail(variables.id) });
            toast.success("Assessment updated");
        },
        onError: (error: Error) => {
            toast.error(`Failed to update assessment: ${error.message}`);
        },
    });
}

export function useUpdateAssessmentStatus() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, status }: { id: string; status: 'draft' | 'published' | 'submitted' | 'verified' | 'released' }) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "update", "assessments", id);

            const result = await updateAssessmentStatus(id, profile.tenant_id, status, user.id);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: `assessment.status_${status}`,
                entityType: "assessment",
                entityId: id,
                details: { newStatus: status },
            });

            return result;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: assessmentKeys.all });
            queryClient.invalidateQueries({ queryKey: assessmentKeys.detail(variables.id) });
            toast.success("Assessment status updated");
        },
        onError: (error: Error) => {
            toast.error(`Failed to update status: ${error.message}`);
        },
    });
}

export function useDeleteAssessment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "assessments", id);

            const result = await deleteAssessment(id, profile.tenant_id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "assessment.deleted",
                entityType: "assessment",
                entityId: id,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: assessmentKeys.all });
            toast.success("Assessment deleted");
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete assessment: ${error.message}`);
        },
    });
}
