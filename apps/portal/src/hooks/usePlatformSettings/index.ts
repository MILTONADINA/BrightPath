/**
 * Platform Settings Hooks
 *
 * Hooks for platform admin pages: API Keys, Changelog, Maintenance Mode, HOD Audit
 */

// Re-export types
export type {
  ApiKey,
  ChangelogEntry,
  MaintenanceConfig,
  OrphanedHOD,
  DepartmentOption,
} from "@/lib/api/platform";

export {
  useApiKeys,
  useCreateApiKey,
  useDeleteApiKey,
  useToggleApiKey,
} from "./api-keys";

export {
  useChangelogEntries,
  useSaveChangelogEntry,
  useDeleteChangelogEntry,
  usePublishChangelogEntry,
} from "./changelog";

export {
  useMaintenanceConfig,
  useSaveMaintenanceConfig,
  useOrphanedHODs,
  useDepartmentsForAudit,
  useBulkAssignHODs,
} from "./maintenance-hod";

export {
  useTenantAnalyticsComparison,
  useTenantCRMData,
  useSaveTenantCRM,
  useTenantCountsByLevel,
  useUsageQuotasData,
} from "./analytics-crm";

export {
  useAllTenantsList,
  useContractOverrides,
  useCreateContractOverride,
  usePlanCatalog,
  usePlanFeatures,
  useDeletePlanCatalogItem,
} from "./plans-contracts";

export {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
  useDeletePlatformSettingsArrayItem,
  useSavePlatformSettingsValue,
  useTestPlatformWebhook,
} from "./settings-json";
