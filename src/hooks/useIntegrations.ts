/**
 * Integrations/M-Pesa Hooks
 * 
 * React Query hooks for M-Pesa configuration
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    fetchMpesaSettings,
    saveMpesaSettings,
    testMpesaConnection,
    type MpesaFormData,
} from '@/lib/api/integrations';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// ============================================================================
// M-PESA HOOKS
// ============================================================================

export function useMpesaSettings() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['mpesa-settings', profile?.tenant_id],
        queryFn: () => {
            if (!profile?.tenant_id) return null;
            return fetchMpesaSettings(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
        staleTime: 1000 * 60 * 5, // 5 minutes
    });
}

export function useSaveMpesaSettings() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (params: { formData: MpesaFormData; existingId?: string }) => {
            if (!profile?.tenant_id || !profile?.id) throw new Error('Tenant information not found');
            
            await requirePermission(profile.id, "update", "mpesa_settings");

            await saveMpesaSettings(profile.tenant_id, params.formData, params.existingId);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "integrations.mpesa_update",
                entityType: "mpesa_settings",
                entityId: params.existingId,
                details: { shortcode: params.formData.shortcode }
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['mpesa-settings'] });
            toast.success('M-Pesa configuration saved successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to save configuration: ${error.message}`);
        },
    });
}

export function useTestMpesaConnection() {
    return useMutation({
        mutationFn: async (params: {
            shortcode: string;
            consumer_key: string;
            consumer_secret: string;
            is_sandbox: boolean;
        }) => {
            return testMpesaConnection(params);
        },
        onSuccess: (data) => {
            if (data?.success) {
                toast.success('M-Pesa connection test successful!');
            } else {
                toast.error(`Connection test failed: ${data?.error || 'Unknown error'}`);
            }
        },
        onError: (error: Error) => {
            toast.error(`Connection test failed: ${error.message}`);
        },
    });
}

// ============================================================================
// BANK ACCOUNT HOOKS
// ============================================================================

import {
    fetchBankAccountSettings,
    saveBankAccountSettings,
    type BankAccountSettings
} from '@/lib/api/integrations';

export function useBankAccountSettings() {
    const { profile } = useAuth();
    const tenantId = profile?.tenant_id;

    return useQuery({
        queryKey: ['bank-account-settings', tenantId],
        queryFn: async () => {
            if (!tenantId) return null;
            return fetchBankAccountSettings(tenantId);
        },
        enabled: !!tenantId
    });
}

export function useSaveBankAccountSettings() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: BankAccountSettings) => {
             if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
             await requirePermission(profile.id, "update", "bank_account_settings");
             
             await saveBankAccountSettings({ ...data, tenant_id: profile.tenant_id });
             
             await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "integrations.bank_account_update",
                entityType: "bank_account_settings",
                entityId: profile.tenant_id,
                details: { bankName: data.bank_name }
             });
        },
        onSuccess: () => {
             queryClient.invalidateQueries({ queryKey: ['bank-account-settings'] });
             toast.success('Bank account settings saved');
        },
        onError: (error: Error) => {
             toast.error(error.message);
        }
    });
}

// ============================================================================
// GOOGLE CLASSROOM HOOKS
// ============================================================================

import {
    fetchGoogleClassroomIntegration,
    syncClassroomCourses,
    type ClassroomCourse
} from '@/lib/api/integrations';

export function useGoogleClassroomIntegration() {
    return useQuery({
        queryKey: ['google-classroom-integration'],
        queryFn: fetchGoogleClassroomIntegration,
    });
}

export function useSyncClassroomCourses() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (courses: ClassroomCourse[]) => {
            if (!profile?.tenant_id) throw new Error('Tenant ID not found');
            await syncClassroomCourses(courses, profile.tenant_id);
        },
        onSuccess: () => {
             queryClient.invalidateQueries({ queryKey: ['classes'] });
        }
    });
}
