/**
 * Grades - grade mutations
 */

import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    enterGrade,
    bulkEnterGrades,
    updateGrade,
    upsertGrade,
    bulkUpsertGrades,
    verifyGrade,
    deleteGrade,
    type EnterGradeInput,
} from '@/lib/api/grades';
import {
    isStaleGradeBaseVersion,
    STALE_GRADE_WRITE_MESSAGE,
} from '@/lib/api/grades/grade-base-version';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { gradeKeys } from './keys';

/**
 * A stale base version means the rows on screen are no longer the server's: refetch
 * them and tell the user. Nothing was written, so nothing is overwritten.
 */
function reportGradeWriteError(queryClient: QueryClient, error: Error, failure: string): void {
    if (isStaleGradeBaseVersion(error)) {
        void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
        toast.error(STALE_GRADE_WRITE_MESSAGE);
        return;
    }
    toast.error(`${failure}: ${error.message}`);
}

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
            void Promise.all([
              queryClient.invalidateQueries({
                queryKey: gradeKeys.studentGrades(variables.student_id, variables.term_id)
            }),
              queryClient.invalidateQueries({
                queryKey: gradeKeys.classGrades(variables.class_id, variables.subject_id, variables.assessment_id)
            }),
              queryClient.invalidateQueries({
                queryKey: gradeKeys.statistics(variables.class_id, variables.subject_id, variables.assessment_id)
            }),
            ]);
            toast.success("Grade entered successfully");
        },
        onError: (error: Error) => {
            reportGradeWriteError(queryClient, error, "Failed to enter grade");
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
            void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grades entered successfully");
        },
        onError: (error: Error) => {
            reportGradeWriteError(queryClient, error, "Failed to enter grades");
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
            void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grade updated successfully");
        },
        onError: (error: Error) => {
            reportGradeWriteError(queryClient, error, "Failed to update grade");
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
            void Promise.all([
              queryClient.invalidateQueries({ queryKey: gradeKeys.all }),
              queryClient.invalidateQueries({
                queryKey: gradeKeys.assessmentGrades(variables.assessment_id)
            }),
            ]);
            toast.success("Grade saved successfully");
        },
        onError: (error: Error) => {
            reportGradeWriteError(queryClient, error, "Failed to save grade");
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
            void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grades saved successfully");
        },
        onError: (error: Error) => {
            reportGradeWriteError(queryClient, error, "Failed to save grades");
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
            void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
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
            void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
            toast.success("Grade deleted");
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete grade: ${error.message}`);
        },
    });
}
