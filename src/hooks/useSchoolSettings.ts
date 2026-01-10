/**
 * School Settings Hooks
 * 
 * Hooks for the SchoolSettings admin page
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchSchoolProfile,
  updateSchoolProfile,
  fetchAcademicYearsForSettings,
  fetchTermsForAcademicYear,
  fetchCommunicationSettings,
  saveCommunicationSettings,
  fetchTenantConfig,
  saveTenantConfig,
  type SchoolProfileData,
  type CommunicationSettings,
  type TenantConfigData,
} from "@/lib/api/admin";

export type { SchoolProfileData, CommunicationSettings, TenantConfigData };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to fetch school profile data
 */
export function useSchoolProfile() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["school-profile", profile?.school_id],
    queryFn: () => fetchSchoolProfile(profile!.school_id!),
    enabled: !!profile?.school_id,
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * Hook to update school profile
 */
export function useUpdateSchoolProfile() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Partial<SchoolProfileData>) => {
      if (!profile?.tenant_id || !profile?.school_id || !profile?.id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "update", "school_profile", profile.school_id);
      
      const result = await updateSchoolProfile(profile.school_id, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "school_profile.updated",
        entityType: "school_profile",
        entityId: profile.school_id,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["school-profile", profile?.school_id] });
      toast.success("School profile settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });
}

/**
 * Hook to fetch academic years for settings
 */
export function useAcademicYearsForSettings() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["academic-years-settings", profile?.school_id],
    queryFn: () => fetchAcademicYearsForSettings(profile!.school_id!),
    enabled: !!profile?.school_id,
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * Hook to fetch terms for an academic year
 */
export function useTermsForAcademicYear(academicYearId: string | undefined) {
  return useQuery({
    queryKey: ["terms-for-academic-year", academicYearId],
    queryFn: () => fetchTermsForAcademicYear(academicYearId!),
    enabled: !!academicYearId,
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * Hook to fetch communication settings
 */
export function useCommunicationSettings() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["communication-settings", profile?.tenant_id],
    queryFn: () => fetchCommunicationSettings(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to save communication settings
 */
export function useSaveCommunicationSettings() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: CommunicationSettings) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "update", "communication_settings");
      
      const result = await saveCommunicationSettings(profile.tenant_id, settings);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "communication_settings.updated",
        entityType: "communication_settings",
        entityId: profile.tenant_id,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communication-settings", profile?.tenant_id] });
      toast.success("Communication channel settings saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });
}

/**
 * Hook to fetch tenant config
 */
export function useTenantConfig() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["tenant-config", profile?.tenant_id],
    queryFn: () => fetchTenantConfig(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Hook to save tenant config
 */
export function useSaveTenantConfig() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (config: Record<string, unknown>) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "update", "tenant_config");
      
      const result = await saveTenantConfig(profile.tenant_id, config);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "tenant_config.updated",
        entityType: "tenant_config",
        entityId: profile.tenant_id,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-config", profile?.tenant_id] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });
}
