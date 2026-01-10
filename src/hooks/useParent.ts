/**
 * Parent Portal Hooks
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchParentChildren,
  fetchChildGrades,
  fetchChildAttendance,
  fetchChildFees,
  fetchParentMessages,
  type ParentChild,
  type ChildGrade,
  type ChildAttendance,
  type ChildFee,
} from '@/lib/api/parent';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { ParentChild, ChildGrade, ChildAttendance, ChildFee };

export function useParentChildren(parentId: string | undefined) {
  return useQuery({
    queryKey: ['parent-children', parentId],
    queryFn: () => fetchParentChildren(parentId!),
    enabled: !!parentId,
    staleTime: 1000 * 60 * 5,
  });
}

export function useChildGrades(studentId: string | undefined) {
  return useQuery({
    queryKey: ['child-grades', studentId],
    queryFn: () => fetchChildGrades(studentId!),
    enabled: !!studentId,
  });
}

export function useChildAttendance(studentId: string | undefined) {
  return useQuery({
    queryKey: ['child-attendance', studentId],
    queryFn: () => fetchChildAttendance(studentId!),
    enabled: !!studentId,
  });
}

export function useChildFees(studentId: string | undefined) {
  return useQuery({
    queryKey: ['child-fees', studentId],
    queryFn: () => fetchChildFees(studentId!),
    enabled: !!studentId,
  });
}

export function useParentMessages(parentId: string | undefined) {
  return useQuery({
    queryKey: ['parent-messages', parentId],
    queryFn: () => fetchParentMessages(parentId!),
    enabled: !!parentId,
  });
}

// ============================================================================
// PARENT PROFILE PAGE - Hooks
// ============================================================================

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchParentProfile,
  fetchNotificationPreferences,
  updateParentProfile,
  updateNotificationPreferences,
  fetchParentTerms,
  fetchParentGradesForTerm,
  fetchParentalConsents,
  updateConsentResponse,
  type ParentProfileData,
  type NotificationPreferences,
  type UpdateProfileData,
  type UpdatePreferencesData,
  type TermItem,
  type GradeWithDetails,
  type ConsentRequest,
} from '@/lib/api/parent';

export type { ParentProfileData, NotificationPreferences, UpdateProfileData, UpdatePreferencesData, TermItem, GradeWithDetails, ConsentRequest };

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
      queryClient.invalidateQueries({ queryKey: ['parent-profile'] });
      toast.success("Profile updated");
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
      queryClient.invalidateQueries({ queryKey: ['parent-preferences'] });
      toast.success("Preferences updated");
    },
    onError: (error) => toast.error(`Update failed: ${error.message}`),
  });
}

// ============================================================================
// PARENT GRADES PAGE - Hooks
// ============================================================================

export function useParentTerms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['terms', tenantId],
    queryFn: () => fetchParentTerms(tenantId!),
    enabled: !!tenantId,
  });
}

export function useParentGradesForTerm(studentId: string | undefined, termId: string | undefined) {
  return useQuery({
    queryKey: ['parent-grades', studentId, termId],
    queryFn: () => fetchParentGradesForTerm(studentId!, termId!),
    enabled: !!studentId && !!termId,
  });
}

// ============================================================================
// PARENTAL CONSENT PAGE - Hooks
// ============================================================================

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
      queryClient.invalidateQueries({ queryKey: ['parental-consents'] });
      toast.success("Consent response recorded");
    },
    onError: (error) => toast.error(`Failed to update consent: ${error.message}`),
  });
}

// ============================================================================
// PARENTAL CONSENT PAGE - More Hooks
// ============================================================================

import {
  fetchParentLinkedStudents,
  fetchConsentRecords,
  grantConsent,
  fetchStudentClassInfo,
  fetchPrincipal,
  fetchChildFeesDetails,
  type LinkedStudent,
  type ConsentRecordWithStudent,
  type StudentClassInfo,
  type PrincipalInfo,
  type ChildFeeWithType,
} from '@/lib/api/parent';

export type { LinkedStudent, ConsentRecordWithStudent, StudentClassInfo, PrincipalInfo, ChildFeeWithType };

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
            entityId: params.studentId, // or create a composite ID or return ID from API
            details: { type: params.consentType }
        });
        return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['consent-records'] });
      toast.success("Consent updated");
    },
    onError: (error) => toast.error(`Failed to update consent: ${error.message}`),
  });
}

// ============================================================================
// PARENT MESSAGES PAGE - Hooks
// ============================================================================

export function useStudentClassInfo(studentId: string | undefined, schoolId: string | undefined) {
  return useQuery({
    queryKey: ['student-class-info', studentId],
    queryFn: () => fetchStudentClassInfo(studentId!, schoolId!),
    enabled: !!studentId && !!schoolId,
  });
}

export function usePrincipal(schoolId: string | undefined) {
  return useQuery({
    queryKey: ['principal', schoolId],
    queryFn: () => fetchPrincipal(schoolId!),
    enabled: !!schoolId,
  });
}

// ============================================================================
// CHILD FEES PAGE - Hooks  
// ============================================================================

export function useChildFeesDetails(studentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['child-fees-details', studentId, tenantId],
    queryFn: () => fetchChildFeesDetails(studentId!, tenantId!),
    enabled: !!studentId && !!tenantId,
  });
}

// ============================================================================
// CHILD FEES PAGE - Hooks for Invoices/Payments
// ============================================================================

import {
  fetchChildInvoices,
  fetchChildPayments,
  fetchCurrentTerm,
  type ChildInvoice,
  type ChildPayment,
  type CurrentTerm,
} from '@/lib/api/parent';

export type { ChildInvoice, ChildPayment, CurrentTerm };

export function useChildInvoices(studentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['child-invoices', studentId, tenantId],
    queryFn: () => fetchChildInvoices(studentId!, tenantId!),
    enabled: !!studentId && !!tenantId,
  });
}

export function useChildPayments(tenantId: string | undefined, invoiceIds: string[] | undefined) {
  return useQuery({
    queryKey: ['child-payments', tenantId, invoiceIds],
    queryFn: () => fetchChildPayments(tenantId!, invoiceIds!),
    enabled: !!tenantId && !!invoiceIds && invoiceIds.length > 0,
  });
}

// ============================================================================
// PARENT HOME - Current Term Hook
// ============================================================================

export function useCurrentTerm(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['current-term', tenantId],
    queryFn: () => fetchCurrentTerm(tenantId!),
    enabled: !!tenantId,
  });
}

// ============================================================================
// CHILD ASSIGNMENTS PAGE - Hooks
// ============================================================================

import {
  fetchParentLinkedChildrenActive,
  fetchChildAttendanceForMonth,
  fetchPaymentReceipts,
  type LinkedChildWithProfile,
  type AttendanceRecordForMonth,
  type PaymentReceiptInfo,
} from '@/lib/api/parent';

export type { LinkedChildWithProfile, AttendanceRecordForMonth, PaymentReceiptInfo };

export function useParentLinkedChildrenActive(parentId: string | undefined) {
  return useQuery({
    queryKey: ['parent-children', parentId],
    queryFn: () => fetchParentLinkedChildrenActive(parentId!),
    enabled: !!parentId,
  });
}

// ============================================================================
// CHILD ATTENDANCE PAGE - Hooks
// ============================================================================

export function useChildAttendanceForMonth(
  studentId: string | undefined,
  tenantId: string | undefined,
  monthStart: string | undefined,
  monthEnd: string | undefined
) {
  return useQuery({
    queryKey: ['child-attendance', studentId, monthStart, monthEnd, tenantId],
    queryFn: () => fetchChildAttendanceForMonth(studentId!, tenantId!, monthStart!, monthEnd!),
    enabled: !!studentId && !!tenantId && !!monthStart && !!monthEnd,
  });
}

// ============================================================================
// PARENT FEES PAGE - Hooks
// ============================================================================

export function usePaymentReceipts(invoiceId: string | undefined) {
  return useQuery({
    queryKey: ['payment-receipts', invoiceId],
    queryFn: () => fetchPaymentReceipts(invoiceId!),
    enabled: !!invoiceId,
  });
}
