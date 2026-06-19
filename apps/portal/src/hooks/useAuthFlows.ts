/**
 * Auth/Invitation Hooks
 * 
 * React Query hooks for invitation and plan management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import {
    fetchInvitationByToken,
    signUpForInvitation,
    acceptInvitation,
    signInWithPassword,
    fetchPlanDefinitions,
    upgradePlan,
} from '@/lib/api/auth';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { requirePermission } from '@/lib/authorization/checkPermissions';

// ============================================================================
// INVITATION HOOKS
// ============================================================================

export function useInvitation(token: string | null) {
    return useQuery({
        queryKey: ['invitation', token],
        queryFn: async () => {
            if (!token) return null;
            return fetchInvitationByToken(token);
        },
        enabled: !!token,
        staleTime: 5 * 60 * 1000,
    });
}

export function useAcceptInvitation() {
    const navigate = useNavigate();

    return useMutation({
        mutationFn: async (params: {
            email: string;
            password: string;
            displayName: string;
            username: string;
            invitationToken: string;
        }) => {
            // Step 1: Sign up
            const signupResult = await signUpForInvitation(
                params.email,
                params.password,
                params.displayName,
                params.username
            );

            if (!signupResult) {
                throw new Error('Failed to create account');
            }

            // Step 2: Accept invitation via RPC
            const accepted = await acceptInvitation(
                params.invitationToken,
                signupResult.userId
            );

            if (!accepted) {
                throw new Error('Failed to accept invitation');
            }

            // Step 3: Sign in
            const signedIn = await signInWithPassword(params.email, params.password);

            if (!signedIn) {
                throw new Error('Account created but sign-in failed');
            }

            await logAuditEvent({
                userId: signupResult.userId,
                tenantId: "system", // Or derived from invitation
                action: "invitation.accepted",
                entityType: "user",
                entityId: signupResult.userId,
            });

            return { success: true };
        },
        onSuccess: () => {
            toast.success('Account created successfully!');
            setTimeout(() => {
                navigate('/');
            }, 1000);
        },
        onError: (error: Error) => {
            toast.error(error.message);
        },
    });
}

// ============================================================================
// PLAN SELECTION HOOKS
// ============================================================================

export function usePlanDefinitions() {
    return useQuery({
        queryKey: ['plan-definitions'],
        queryFn: fetchPlanDefinitions,
        staleTime: 60 * 60 * 1000,
    });
}

export function useUpgradePlan() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    return useMutation({
        mutationFn: async (params: {
            planId: string;
            planTier?: string;
            billingCycle: 'monthly' | 'yearly';
        }) => {
            if (!profile?.tenant_id || !profile?.id) throw new Error('No tenant found');

            await requirePermission(profile.id, "update", "tenant_plan");

            // upgradePlan -> POST /organization/plan/upgrade takes the
            // plan_catalog UUID and the billing cycle; the tenant is derived
            // from the JWT server-side.
            await upgradePlan(params.planId, params.billingCycle);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "plan.upgraded",
                entityType: "tenant_plan",
                entityId: params.planId,
                details: { tier: params.planTier, cycle: params.billingCycle },
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['tenant-plan'] });
            queryClient.invalidateQueries({ queryKey: ['entitlements'] });
            toast.success('Plan updated successfully');
            navigate('/');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update plan: ${error.message}`);
        },
    });
}

// ============================================================================
// EMAIL WHITELIST HOOKS
// ============================================================================

import {
    fetchEmailWhitelist,
    addEmailToWhitelist,
    deleteEmailFromWhitelist,
    type EmailWhitelistEntry,
} from '@/lib/api/auth';

export type { EmailWhitelistEntry };

export function useEmailWhitelist(tenantId: string | undefined) {
    return useQuery({
        queryKey: ['email-whitelist', tenantId],
        queryFn: () => fetchEmailWhitelist(tenantId!),
        enabled: !!tenantId,
        staleTime: 10 * 60 * 1000,
    });
}

export function useAddEmailToWhitelist() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (entry: Parameters<typeof addEmailToWhitelist>[0]) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            // Check permission
            await requirePermission(profile.id, "manage", "whitelist");
            
            await addEmailToWhitelist(entry);
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "whitelist.added",
                entityType: "whitelist_entry",
                entityId: entry.email,
                details: { userType: entry.user_type }
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['email-whitelist'] });
            toast.success('Email added to whitelist');
        },
        onError: (error: Error) => {
            toast.error(`Failed to add email: ${error.message}`);
        },
    });
}

export function useDeleteEmailFromWhitelist() {
    const { profile } = useAuth();
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: async (id: string) => {
             if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            // Check permission
            await requirePermission(profile.id, "manage", "whitelist");

            await deleteEmailFromWhitelist(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "whitelist.removed",
                entityType: "whitelist_entry",
                entityId: id,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['email-whitelist'] });
            toast.success('Email removed from whitelist');
        },
        onError: (error: Error) => {
            toast.error(`Failed to remove email: ${error.message}`);
        },
    });
}
