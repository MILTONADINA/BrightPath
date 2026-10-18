/**
 * Parent - profile, preferences, consent management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import {
  fetchParentProfile,
  fetchNotificationPreferences,
  updateParentProfile,
  updateNotificationPreferences,
  fetchParentalConsents,
  updateConsentResponse,
  fetchParentLinkedStudents,
  fetchConsentRecords,
  grantConsent,
  type ParentProfileData,
  type NotificationPreferences,
  type UpdateProfileData,
  type UpdatePreferencesData,
  type ConsentRequest,
  type LinkedStudent,
  type ConsentRecordWithStudent,
} from '@/lib/api/parent';

export type {
  ParentProfileData,
  NotificationPreferences,
  UpdateProfileData,
  UpdatePreferencesData,
  ConsentRequest,
  LinkedStudent,
  ConsentRecordWithStudent,
};

export function useParentProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['parent-profile', userId],
    queryFn: () => fetchParentProfile(userId!),
    enabled: !!userId,
  });
}

export function useNotificationPreferences(userId: string | undefined) {
  return useQuery({
    queryKey: ['parent-preferences', userId],
    queryFn: () => fetchNotificationPreferences(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  });
}

export function useUpdateParentProfile() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (params: { userId: string; data: UpdateProfileData }) => {
        if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
        await requirePermission(profile.id, "update", "parent_profile");
        const result = await updateParentProfile(params.userId, params.data);
         await logAuditEvent({
            userId: profile.id,
            tenantId: profile.tenant_id,
            action: "parent.profile_update",
            entityType: "parent_profile",
            entityId: params.userId,
            details: { changes: Object.keys(params.data) }
        });
        return result;
    },
    onSuccess: () => {
      toast.success("Profile updated");
      return queryClient.invalidateQueries({ queryKey: ['parent-profile'] });
    },
    onError: (error) => toast.error(`Update failed: ${error.message}`),
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (params: { userId: string; tenantId: string; prefs: UpdatePreferencesData }) => {
        if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
        await requirePermission(profile.id, "update", "notification_preferences");
        const result = await updateNotificationPreferences(params.userId, params.tenantId, params.prefs);
        await logAuditEvent({
            userId: profile.id,
            tenantId: profile.tenant_id,
            action: "parent.preferences_update",
            entityType: "notification_preferences",
            entityId: params.userId,
        });
        return result;
    },
    onSuccess: () => {
      toast.success("Preferences updated");
      return queryClient.invalidateQueries({ queryKey: ['parent-preferences'] });
    },
    onError: (error) => toast.error(`Update failed: ${error.message}`),
  });
}

export function useParentalConsents(parentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['parental-consents', parentId, tenantId],
    queryFn: () => fetchParentalConsents(parentId!, tenantId!),
    enabled: !!parentId && !!tenantId,
  });
}

export function useUpdateConsentResponse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (params: { consentId: string; response: 'approved' | 'denied' }) => {
        if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
        await requirePermission(profile.id, "update", "consent_response");
        const result = await updateConsentResponse(params.consentId, params.response);
         await logAuditEvent({
            userId: profile.id,
            tenantId: profile.tenant_id,
            action: params.response === 'approved' ? "consent.approved" : "consent.denied",
            entityType: "consent_request",
            entityId: params.consentId,
            details: { response: params.response }
        });
        return result;
    },
    onSuccess: () => {
      toast.success("Consent response recorded");
      return queryClient.invalidateQueries({ queryKey: ['parental-consents'] });
    },
    onError: (error) => toast.error(`Failed to update consent: ${error.message}`),
  });
}

export function useParentLinkedStudents(parentId: string | undefined) {
  return useQuery({
    queryKey: ['parent-students', parentId],
    queryFn: () => fetchParentLinkedStudents(parentId!),
    enabled: !!parentId,
  });
}

export function useConsentRecords(parentId: string | undefined) {
  return useQuery({
    queryKey: ['consent-records', parentId],
    queryFn: () => fetchConsentRecords(parentId!),
    enabled: !!parentId,
  });
}

export function useGrantConsent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (params: {
      parentId: string;
      tenantId: string;
      studentId: string;
      consentType: string;
      granted: boolean;
    }) => {
        if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
        await requirePermission(profile.id, "create", "consent_grant");
        const result = await grantConsent(params.parentId, params.tenantId, params.studentId, params.consentType, params.granted);
        await logAuditEvent({
            userId: profile.id,
            tenantId: profile.tenant_id,
            action: params.granted ? "consent.granted" : "consent.revoked",
            entityType: "consent_grant",
            entityId: params.studentId,
            details: { type: params.consentType }
        });
        return result;
    },
    onSuccess: () => {
      toast.success("Consent updated");
      return queryClient.invalidateQueries({ queryKey: ['consent-records'] });
    },
    onError: (error) => toast.error(`Failed to update consent: ${error.message}`),
  });
}
