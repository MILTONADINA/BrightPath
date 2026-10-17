/**
 * Platform Settings Hooks
 *
 * Hooks for platform admin pages: API-key diagnostics, changelog, and HOD audit
 */

// Re-export types
export type {
  ApiKey,
  ChangelogEntry,
  OrphanedHOD,
  DepartmentOption,
} from "@/lib/api/platform";

export { useApiKeys } from "./api-keys";

export {
  useChangelogEntries,
  useSaveChangelogEntry,
  useDeleteChangelogEntry,
  usePublishChangelogEntry,
} from "./changelog";

export {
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
