/**
 * Platform Settings Hooks
 * 
 * Hooks for platform admin pages: API Keys, Changelog, Maintenance Mode, HOD Audit
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchApiKeys,
  saveApiKeys,
  fetchChangelogEntries,
  saveChangelogEntries,
  fetchMaintenanceConfig,
  saveMaintenanceConfig,
  fetchOrphanedHODs,
  fetchDepartmentsForAudit,
  assignHodToDepartment,
  type ApiKey,
  type ChangelogEntry,
  type MaintenanceConfig,
  type OrphanedHOD,
  type DepartmentOption,
} from "@/lib/api/platform";

// Re-export types
// Re-export types
export type { ApiKey, ChangelogEntry, MaintenanceConfig, OrphanedHOD, DepartmentOption };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
// ============================================================================
// API KEYS HOOKS
// ============================================================================

export function useApiKeys() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["platform-api-keys", profile?.tenant_id],
    queryFn: fetchApiKeys,
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateApiKey() {
  const queryClient = useQueryClient();
  const { data: existingKeys } = useApiKeys();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (payload: { name: string; permissions: string[] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "create", "api_key");

      const newKey = `bp_${crypto.randomUUID().replace(/-/g, "").slice(0, 32)}`;
      const keyPrefix = newKey.slice(0, 8) + "...";

      const newApiKey: ApiKey = {
        id: crypto.randomUUID(),
        name: payload.name,
        key_prefix: keyPrefix,
        permissions: payload.permissions,
        last_used_at: null,
        created_at: new Date().toISOString(),
        expires_at: null,
        is_active: true,
        usage_count: 0,
      };

      const updatedKeys = [...(existingKeys || []), newApiKey];
      await saveApiKeys(updatedKeys);
      
      await logAuditEvent({
          userId: profile.id,
          tenantId: profile.tenant_id,
          action: "api_key.created",
          entityType: "api_key",
          entityId: newApiKey.id,
          details: { name: payload.name }
      });

      return newKey;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-api-keys"] });
      toast.success("API key created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create key: ${error.message}`);
    },
  });
}

export function useDeleteApiKey() {
  const queryClient = useQueryClient();
  const { data: existingKeys } = useApiKeys();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (keyId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "delete", "api_key", keyId);

      const updatedKeys = (existingKeys || []).filter(k => k.id !== keyId);
      await saveApiKeys(updatedKeys);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "api_key.deleted",
        entityType: "api_key",
        entityId: keyId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-api-keys"] });
      toast.success("API key deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete key: ${error.message}`);
    },
  });
}

export function useToggleApiKey() {
  const queryClient = useQueryClient();
  const { data: existingKeys } = useApiKeys();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (keyId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      // Update logic here? Assuming "toggle" permission or just "update"
      await requirePermission(profile.id, "update", "api_key", keyId);

      const updatedKeys = (existingKeys || []).map(k =>
        k.id === keyId ? { ...k, is_active: !k.is_active } : k
      );
      await saveApiKeys(updatedKeys);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "api_key.toggled",
        entityType: "api_key",
        entityId: keyId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-api-keys"] });
      toast.success("API key updated");
    },
  });
}

// ============================================================================
// CHANGELOG HOOKS
// ============================================================================

export function useChangelogEntries() {
  return useQuery({
    queryKey: ["platform-changelog"],
    queryFn: fetchChangelogEntries,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveChangelogEntry() {
  const queryClient = useQueryClient();
  const { data: existingEntries } = useChangelogEntries();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (entry: ChangelogEntry) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "changelog");
      
      const existing = existingEntries || [];
      const isNew = !existing.find(e => e.id === entry.id);
      const updated = isNew
        ? [entry, ...existing]
        : existing.map(e => (e.id === entry.id ? entry : e));
      await saveChangelogEntries(updated);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: isNew ? "changelog.created" : "changelog.updated",
        entityType: "changelog_entry",
        entityId: entry.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-changelog"] });
      toast.success("Entry saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

export function useDeleteChangelogEntry() {
  const queryClient = useQueryClient();
  const { data: existingEntries } = useChangelogEntries();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "changelog");

      const updated = (existingEntries || []).filter(e => e.id !== id);
      await saveChangelogEntries(updated);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "changelog.deleted",
        entityType: "changelog_entry",
        entityId: id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-changelog"] });
      toast.success("Entry deleted");
    },
  });
}

export function usePublishChangelogEntry() {
  const queryClient = useQueryClient();
  const { data: existingEntries } = useChangelogEntries();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "changelog");

      const updated = (existingEntries || []).map(e =>
        e.id === id
          ? { ...e, is_published: true, published_at: new Date().toISOString() }
          : e
      );
      await saveChangelogEntries(updated);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "changelog.published",
        entityType: "changelog_entry",
        entityId: id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-changelog"] });
      toast.success("Entry published");
    },
  });
}

// ============================================================================
// MAINTENANCE MODE HOOKS
// ============================================================================

export function useMaintenanceConfig() {
  return useQuery({
    queryKey: ["maintenance-mode"],
    queryFn: fetchMaintenanceConfig,
  });
}

export function useSaveMaintenanceConfig() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (config: MaintenanceConfig) => {
       if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
       
       await requirePermission(profile.id, "manage", "maintenance");

       await saveMaintenanceConfig(config);

       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "maintenance.updated",
        entityType: "platform_config",
        entityId: "maintenance",
        details: { enabled: config.enabled },
      });
      
      return config;
    },
    onSuccess: (_, config) => {
      queryClient.invalidateQueries({ queryKey: ["maintenance-mode"] });
      toast.success(
        config.enabled
          ? "Maintenance mode enabled"
          : "Maintenance mode disabled"
      );
    },
    onError: (error: Error) => {
      toast.error(`Failed to update: ${error.message}`);
    },
  });
}

// ============================================================================
// HOD AUDIT HOOKS
// ============================================================================

export function useOrphanedHODs() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["orphaned-hods", profile?.tenant_id],
    queryFn: () => fetchOrphanedHODs(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useDepartmentsForAudit() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["departments", profile?.tenant_id],
    queryFn: () => fetchDepartmentsForAudit(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 60 * 60 * 1000,
  });
}

export function useBulkAssignHODs() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignments: Array<{ hodId: string; departmentId: string }>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "department");

      const results = [];
      for (const { hodId, departmentId } of assignments) {
        const result = await assignHodToDepartment(hodId, departmentId);
        results.push({ hodId, departmentId, ...result });
      }

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "hod.bulk_assigned",
        entityType: "department_hod",
        entityId: "bulk",
        details: { count: assignments.length, assignments },
      });

      return results;
    },
    onSuccess: (results) => {
      const successCount = results.filter(r => r.success).length;
      const failCount = results.length - successCount;

      if (successCount > 0) {
        toast.success(`${successCount} HOD(s) assigned successfully`);
      }
      if (failCount > 0) {
        toast.error(`${failCount} assignment(s) failed`);
      }

      queryClient.invalidateQueries({ queryKey: ["orphaned-hods"] });
      queryClient.invalidateQueries({ queryKey: ["departments"] });
    },
    onError: (error: Error) => {
      toast.error(`Bulk assignment failed: ${error.message}`);
    },
  });
}

// ============================================================================
// TENANT ANALYTICS HOOKS
// ============================================================================

export function useTenantAnalyticsComparison() {
  return useQuery({
    queryKey: ["tenant-analytics-comparison"],
    queryFn: async () => {
      const { fetchTenantAnalyticsComparison } = await import("@/lib/api/platform");
      return fetchTenantAnalyticsComparison();
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================================================
// TENANT CRM HOOKS
// ============================================================================

export function useTenantCRMData() {
  return useQuery({
    queryKey: ["platform-tenant-crm"],
    queryFn: async () => {
      const { fetchTenantCRMData } = await import("@/lib/api/platform");
      return fetchTenantCRMData();
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveTenantCRM() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (tenant: import("@/lib/api/platform").TenantCRM) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "crm", tenant.id);

      const { saveTenantCRMData } = await import("@/lib/api/platform");
      await saveTenantCRMData(tenant);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "crm.updated",
        entityType: "tenant_crm",
        entityId: tenant.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-tenant-crm"] });
      toast.success("Saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

// ============================================================================
// CONTRACT OVERRIDES HOOKS
// ============================================================================

export function useAllTenantsList() {
  return useQuery({
    queryKey: ["all-tenants"],
    queryFn: async () => {
      const { fetchAllTenantsList } = await import("@/lib/api/platform");
      return fetchAllTenantsList();
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useContractOverrides(tenantId: string) {
  return useQuery({
    queryKey: ["contract-overrides", tenantId],
    queryFn: async () => {
      const { fetchContractOverrides } = await import("@/lib/api/platform");
      return fetchContractOverrides(tenantId);
    },
    enabled: !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateContractOverride() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (override: {
      tenant_id: string;
      feature_key: string;
      is_enabled: boolean;
      override_value: number | null;
      reason: string | null;
      expires_at: string | null;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "contract", override.tenant_id);

      const { createContractOverride } = await import("@/lib/api/platform");
      await createContractOverride(override);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "contract.override_created",
        entityType: "contract_override",
        entityId: override.feature_key,
        details: { tenant_id: override.tenant_id },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-overrides"] });
      toast.success("Override created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create override: ${error.message}`);
    },
  });
}

// ============================================================================
// PLAN CATALOG HOOKS
// ============================================================================

export function usePlanCatalog() {
  return useQuery({
    queryKey: ["plan-catalog"],
    queryFn: async () => {
      const { fetchPlanCatalog } = await import("@/lib/api/platform");
      return fetchPlanCatalog();
    },
    staleTime: 60 * 60 * 1000,
  });
}

export function usePlanFeatures() {
  return useQuery({
    queryKey: ["plan-features"],
    queryFn: async () => {
      const { fetchPlanFeatures } = await import("@/lib/api/platform");
      return fetchPlanFeatures();
    },
    staleTime: 60 * 60 * 1000,
  });
}

export function useDeletePlanCatalogItem() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (planId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "plan_catalog");

      const { deletePlanCatalogItem } = await import("@/lib/api/platform");
      await deletePlanCatalogItem(planId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "plan.deleted",
        entityType: "plan_catalog_item",
        entityId: planId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plan-catalog"] });
      toast.success("Plan deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });
}

// ============================================================================
// PLATFORM SETTINGS JSON HOOKS (Webhooks, Email Templates, etc.)
// ============================================================================

export function usePlatformSettingsValue<T>(key: string) {
  return useQuery({
    queryKey: ["platform-settings", key],
    queryFn: async () => {
      const { fetchPlatformSettingsValue } = await import("@/lib/api/platform");
      return fetchPlatformSettingsValue<T>(key);
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSavePlatformSettingsArrayItem<T extends { id: string }>() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (params: { key: string; existingItems: T[]; item: T }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "platform_settings");

      const { updatePlatformSettingsArray } = await import("@/lib/api/platform");
      await updatePlatformSettingsArray(params.key, params.existingItems, params.item);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "platform_setting.updated",
        entityType: "platform_setting",
        entityId: params.key,
        details: { itemId: params.item.id },
      });
    },
    onSuccess: (_, { key }) => {
      queryClient.invalidateQueries({ queryKey: ["platform-settings", key] });
      toast.success("Saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

export function useDeletePlatformSettingsArrayItem<T extends { id: string }>() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (params: { key: string; existingItems: T[]; itemId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "platform_settings");

      const { deletePlatformSettingsArrayItem } = await import("@/lib/api/platform");
      await deletePlatformSettingsArrayItem(params.key, params.existingItems, params.itemId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "platform_setting.deleted",
        entityType: "platform_setting",
        entityId: params.key,
        details: { itemId: params.itemId },
      });
    },
    onSuccess: (_, { key }) => {
      queryClient.invalidateQueries({ queryKey: ["platform-settings", key] });
      toast.success("Deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });
}

// ============================================================================
// TENANT COUNTS BY LEVEL
// ============================================================================

export function useTenantCountsByLevel() {
  return useQuery({
    queryKey: ["platform-tenant-counts-by-level"],
    queryFn: async () => {
      const { fetchTenantCountsByLevel } = await import("@/lib/api/platform");
      return fetchTenantCountsByLevel();
    },
    staleTime: 60 * 60 * 1000,
  });
}

// ============================================================================
// SAVE PLATFORM SETTINGS VALUE
// ============================================================================

export function useSavePlatformSettingsValue() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (params: { key: string; value: unknown }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "manage", "platform_settings");

      const { savePlatformSettingsValue } = await import("@/lib/api/platform");
      await savePlatformSettingsValue(params.key, params.value);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "platform_setting.updated",
        entityType: "platform_setting",
        entityId: params.key,
      });
    },
    onSuccess: (_, { key }) => {
      queryClient.invalidateQueries({ queryKey: ["platform-settings", key] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

// ============================================================================
// USAGE QUOTAS HOOKS
// ============================================================================

export function useUsageQuotasData() {
  return useQuery({
    queryKey: ["platform-usage-quotas"],
    queryFn: async () => {
      const { fetchUsageQuotasData } = await import("@/lib/api/platform");
      return fetchUsageQuotasData();
    },
    staleTime: 5 * 60 * 1000,
  });
}

