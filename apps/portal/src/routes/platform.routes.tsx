/**
 * Platform admin route definitions.
 * Includes /platform-admin/*, /platform/* routes.
 */

import { RouteObject } from "react-router-dom";
import { rbacRoute, createRBACRoute, RoleBasedLayout } from "./route-helpers";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Platform Admin lazy imports
const DutyRulesPage = lazyWithRetry(() => import("@/pages/duty-rules/DutyRulesPage"), "DutyRulesPage");
const ReleaseActivationPage = lazyWithRetry(() => import("@/pages/platform/release-activation/ReleaseActivationPage"), "ReleaseActivationPage");
const PlatformAdminDashboard = lazyWithRetry(() => import("@/pages/platform/PlatformDashboard"), "PlatformAdminDashboard");
const Tenants = lazyWithRetry(() => import("@/pages/platform/TenantsManager"), "Tenants");
const TenantProvisioningStatus = lazyWithRetry(() => import("@/pages/platform/tenant-lifecycle/ProvisioningStatusPage"), "TenantProvisioningStatus");
const TenantLifecycle = lazyWithRetry(() => import("@/pages/platform/tenant-lifecycle/TenantLifecyclePage"), "TenantLifecycle");
const Subscriptions = lazyWithRetry(() => import("@/pages/platform/PlatformSubscriptions"), "Subscriptions");
const Transfers = lazyWithRetry(() => import("@/pages/platform/PlatformTransfers"), "Transfers");
const SchemaVariantsPage = lazyWithRetry(() => import("@/pages/platform/schema-variants/SchemaVariantsPage"), "SchemaVariantsPage");
const Presets = lazyWithRetry(() => import("@/pages/platform/CountryPresets"), "Presets");
const FeatureFlags = lazyWithRetry(() => import("@/pages/platform/PlatformFeatureFlags"), "FeatureFlags");
// Feature 28 FR-006: read-only operator view of offline-recovery admission.
const ProfileAdmissionView = lazyWithRetry(() => import("@/pages/platform/ProfileAdmissionView"), "ProfileAdmissionView");
const InstitutionLevelManager = lazyWithRetry(() => import("@/pages/platform/InstitutionLevelManager"), "InstitutionLevelManager");
const PlatformRevenueDashboard = lazyWithRetry(() => import("@/pages/platform/PlatformRevenueDashboard"), "PlatformRevenueDashboard");
const EmailSmsConfiguration = lazyWithRetry(() => import("@/pages/platform/EmailSmsConfiguration"), "EmailSmsConfiguration");
const DatabaseBrowser = lazyWithRetry(() => import("@/pages/platform/DatabaseBrowser"), "DatabaseBrowser");
const TenantDetailPage = lazyWithRetry(() => import("@/pages/platform/TenantDetailPage"), "TenantDetailPage");
const PlatformTenantRestriction = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/PlatformTenantRestrictionPage"), "PlatformTenantRestriction");
const PlatformTenantLifecycle = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage"), "PlatformTenantLifecycle");
const CommercialOffers = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/platform/CommercialOffersPage"), "CommercialOffers");
const ApiKeysManagement = lazyWithRetry(() => import("@/pages/platform/ApiKeysManagement"), "ApiKeysManagement");
const BackupRestoreConsole = lazyWithRetry(() => import("@/pages/platform/BackupRestoreConsole"), "BackupRestoreConsole");
const SupportTicketsDashboard = lazyWithRetry(() => import("@/pages/platform/SupportTicketsDashboard"), "SupportTicketsDashboard");
const EmailTemplatesManager = lazyWithRetry(() => import("@/pages/platform/EmailTemplatesManager"), "EmailTemplatesManager");
const TenantAnalyticsComparison = lazyWithRetry(() => import("@/pages/platform/TenantAnalyticsComparison"), "TenantAnalyticsComparison");
const WebhookManager = lazyWithRetry(() => import("@/pages/platform/WebhookManager"), "WebhookManager");
const ScheduledJobsManager = lazyWithRetry(() => import("@/pages/platform/ScheduledJobsManager"), "ScheduledJobsManager");
const CurrencyLocalizationSettings = lazyWithRetry(() => import("@/pages/platform/CurrencyLocalizationSettings"), "CurrencyLocalizationSettings");
const WhiteLabelSettings = lazyWithRetry(() => import("@/pages/platform/WhiteLabelSettings"), "WhiteLabelSettings");
const OnboardingStatusTracker = lazyWithRetry(() => import("@/pages/platform/OnboardingStatusTracker"), "OnboardingStatusTracker");
// List A BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001, platform operator scope.
const PlatformGrantsPage = lazyWithRetry(() => import("@/pages/platform/platform-grants/PlatformGrantsPage"), "PlatformGrantsPage");
const ChurnAnalysisDashboard = lazyWithRetry(() => import("@/pages/platform/ChurnAnalysisDashboard"), "ChurnAnalysisDashboard");
const UsageQuotasManager = lazyWithRetry(() => import("@/pages/platform/UsageQuotasManager"), "UsageQuotasManager");
const ReferralProgramManager = lazyWithRetry(() => import("@/pages/platform/ReferralProgramManager"), "ReferralProgramManager");
const GeographicMapView = lazyWithRetry(() => import("@/pages/platform/GeographicMapView"), "GeographicMapView");
const BulkTenantOperations = lazyWithRetry(() => import("@/pages/platform/BulkTenantOperations"), "BulkTenantOperations");
const EnvironmentVariablesManager = lazyWithRetry(() => import("@/pages/platform/EnvironmentVariablesManager"), "EnvironmentVariablesManager");
const ChangelogManager = lazyWithRetry(() => import("@/pages/platform/ChangelogManager"), "ChangelogManager");
const IntegrationStatusMonitor = lazyWithRetry(() => import("@/pages/platform/IntegrationStatusMonitor"), "IntegrationStatusMonitor");
const LiveActivityFeed = lazyWithRetry(() => import("@/pages/platform/LiveActivityFeed"), "LiveActivityFeed");
const LicenseContractManagement = lazyWithRetry(() => import("@/pages/platform/LicenseContractManagement"), "LicenseContractManagement");
const GDPRDataExportTools = lazyWithRetry(() => import("@/pages/platform/GDPRDataExportTools"), "GDPRDataExportTools");
const PerformanceMetricsDashboard = lazyWithRetry(() => import("@/pages/platform/PerformanceMetricsDashboard"), "PerformanceMetricsDashboard");
const ABTestingConsole = lazyWithRetry(() => import("@/pages/platform/ABTestingConsole"), "ABTestingConsole");
const NotificationCenter = lazyWithRetry(() => import("@/pages/platform/NotificationCenter"), "NotificationCenter");
const SecurityAuditLog = lazyWithRetry(() => import("@/pages/platform/SecurityAuditLog"), "SecurityAuditLog");
const CustomReportBuilder = lazyWithRetry(() => import("@/pages/platform/CustomReportBuilder"), "CustomReportBuilder");
const TenantNotesCRM = lazyWithRetry(() => import("@/pages/platform/TenantNotesCRM"), "TenantNotesCRM");
const InvoiceManagement = lazyWithRetry(() => import("@/pages/platform/InvoiceManagement"), "InvoiceManagement");
const AuditLogs = lazyWithRetry(() => import("@/pages/platform/PlatformAuditLogs"), "AuditLogs");
// Feature 37 FR-002 / US-37.1: operator audit search, control-plane facts only.
const OperatorControlPlaneAuditSearch = lazyWithRetry(() => import("@/pages/platform/OperatorControlPlaneAuditSearch"), "OperatorControlPlaneAuditSearch");
const DiagnosticsSettings = lazyWithRetry(() => import("@/pages/platform/diagnostics/DiagnosticsSettings"), "DiagnosticsSettings");
const SystemHealthDashboard = lazyWithRetry(() => import("@/pages/platform/SystemHealthDashboard"), "SystemHealthDashboard");
const SubscriptionPlans = lazyWithRetry(() => import("@/pages/platform/SubscriptionPlans"), "SubscriptionPlans");
const PlanFeatures = lazyWithRetry(() => import("@/pages/platform/PlanFeatures"), "PlanFeatures");
const FeatureCatalogue = lazyWithRetry(() => import("@/pages/platform/FeatureCatalogue"), "FeatureCatalogue");
const Settings = lazyWithRetry(() => import("@/pages/Settings"), "Settings");
const PricingTiersPage = lazyWithRetry(() => import("@/pages/platform/PricingTiersPage"), "PricingTiersPage");
const SubscriptionPlansManager = lazyWithRetry(() => import("@/pages/platform/SubscriptionPlansManager"), "SubscriptionPlansManager");
const PrincipalTransferPage = lazyWithRetry(() => import("@/pages/platform/PrincipalTransferPage"), "PrincipalTransferPage");
const NetworkManagement = lazyWithRetry(() => import("@/pages/platform/NetworkManagement"), "NetworkManagement");
const NetworkWizard = lazyWithRetry(() => import("@/pages/platform/NetworkWizard"), "NetworkWizard");
const NetworkDetail = lazyWithRetry(() => import("@/pages/platform/NetworkDetail"), "NetworkDetail");
// Feature 08 cohort-profile evidence (read-only; platform-admin via the /platform-admin root).
const ProfileClaimsPanel = lazyWithRetry(() => import("@/pages/platform/cohort-profiles/ProfileClaimsPanel"), "ProfileClaimsPanel");
const SignalDashboard = lazyWithRetry(() => import("@/pages/platform/cohort-profiles/SignalDashboard"), "SignalDashboard");
const ReleaseControlPage = lazyWithRetry(() => import("@/pages/platform/cohort-profiles/ReleaseControlPage"), "ReleaseControlPage");
const CoverageCensusPage = lazyWithRetry(() => import("@/pages/platform/coverage-census/CoverageCensusPage"), "CoverageCensusPage");
const PlatformSecurityPosture = lazyWithRetry(() => import("@/pages/platform/security-posture/PlatformSecurityPosture"), "PlatformSecurityPosture");
// Feature 93 (US-93.1, US-93.7): operator SaaS lifecycle console and read-only release operations viewer.
const SaasSubscriptionConsole = lazyWithRetry(() => import("@/pages/platform/saas-lifecycle/SaasSubscriptionConsole"), "SaasSubscriptionConsole");
const ReleaseOperationsViewer = lazyWithRetry(() => import("@/pages/platform/saas-lifecycle/ReleaseOperationsViewer"), "ReleaseOperationsViewer");
// Feature 95 US-95.2: platform-operator (PLATFORM_ADMIN) control-plane schedules
// page; the backend jobs.schedule.* capability check remains the authority.
const JobSchedulesPage = lazyWithRetry(() => import("@/pages/platform/job-schedules/JobSchedulesPage"), "JobSchedulesPage");
const CancellationTerms = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/platform/CancellationTermsPage"), "CancellationTermsPage");
const CountryProfileCatalogue = lazyWithRetry(() => import("@/pages/platform/country-profiles/CountryProfileCataloguePage"), "CountryProfileCatalogue");
const OperationEvidence = lazyWithRetry(() => import("@/pages/platform/operation-evidence/OperationEvidence"), "OperationEvidence");

export const platformRoutes: RouteObject[] = [
  rbacRoute("/platform-admin/country-profiles", CountryProfileCatalogue),
  // operator claims and signals
  rbacRoute("/platform-admin/tenant-claims", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/OperatorEvidence"), "TenantClaims")),
  rbacRoute("/platform-admin/check-claims", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/OperatorEvidence"), "CheckClaims")),
  rbacRoute("/platform-admin/record-budget", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/OperatorEvidence"), "RecordBudget")),
  rbacRoute("/platform-admin/submit-locale", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/OperatorEvidence"), "SubmitLocale")),
  rbacRoute("/platform-admin/admit-locale", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/OperatorEvidence"), "AdmitLocale")),
  rbacRoute("/platform-admin/cohort-members", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/MembershipChanges"), "MembershipChanges")),
  rbacRoute("/platform-admin/draft-inventory", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/OperatorEvidence"), "DraftInventory")),
  rbacRoute("/platform-admin/approve-inventory", lazyWithRetry(() => import("@/pages/platform/cohort-profiles/OperatorEvidence"), "ApproveInventory")),
  rbacRoute("/platform-admin", PlatformAdminDashboard),
  rbacRoute("/platform-admin/dashboard", PlatformAdminDashboard),
  rbacRoute("/platform-admin/tenants", Tenants),
  rbacRoute("/platform-admin/tenants/provisioning", TenantProvisioningStatus),
  rbacRoute("/platform-admin/tenants/provisioning/schema-variants", SchemaVariantsPage),
  rbacRoute("/platform-admin/tenants/lifecycle", TenantLifecycle),
  rbacRoute("/platform-admin/tenants/:id", TenantDetailPage),
  rbacRoute("/platform-admin/tenants/:id/restriction", PlatformTenantRestriction),
  // Feature 36: operator lifecycle timeline/actions (BP-SAAS-ACTIVATE-001) and the
  // versioned offer catalogue. The only route of this shape: the feature 14
  // archive/restore panel is reached at /platform-admin/tenants/lifecycle, so it
  // never shadows this screen (an earlier same-shape route wins in React Router).
  rbacRoute("/platform-admin/tenants/:id/lifecycle", PlatformTenantLifecycle),
  rbacRoute("/platform-admin/commercial-offers", CommercialOffers),
  rbacRoute("/platform-admin/cancellation-terms", CancellationTerms),
  rbacRoute("/platform-admin/subscriptions", Subscriptions),
  rbacRoute("/platform-admin/transfers", Transfers),
  rbacRoute("/platform-admin/presets", Presets),
  rbacRoute("/platform-admin/feature-flags", FeatureFlags),
  rbacRoute("/platform-admin/institution-levels", InstitutionLevelManager),
  rbacRoute("/platform-admin/revenue", PlatformRevenueDashboard),
  rbacRoute("/platform-admin/communications", EmailSmsConfiguration),
  rbacRoute("/platform-admin/database", DatabaseBrowser),
  rbacRoute("/platform-admin/api-keys", ApiKeysManagement),
  rbacRoute("/platform-admin/backups", BackupRestoreConsole),
  rbacRoute("/platform-admin/support", SupportTicketsDashboard),
  rbacRoute("/platform-admin/email-templates", EmailTemplatesManager),
  rbacRoute("/platform-admin/tenant-analytics", TenantAnalyticsComparison),
  rbacRoute("/platform-admin/webhooks", WebhookManager),
  rbacRoute("/platform-admin/scheduled-jobs", ScheduledJobsManager),
  rbacRoute("/platform-admin/localization", CurrencyLocalizationSettings),
  rbacRoute("/platform-admin/white-label", WhiteLabelSettings),
  rbacRoute("/platform-admin/onboarding", OnboardingStatusTracker),
  rbacRoute("/platform-admin/churn", ChurnAnalysisDashboard),
  rbacRoute("/platform-admin/quotas", UsageQuotasManager),
  rbacRoute("/platform-admin/referrals", ReferralProgramManager),
  rbacRoute("/platform-admin/geographic", GeographicMapView),
  rbacRoute("/platform-admin/bulk-operations", BulkTenantOperations),
  rbacRoute("/platform-admin/env-variables", EnvironmentVariablesManager),
  rbacRoute("/platform-admin/changelog", ChangelogManager),
  rbacRoute("/platform-admin/integrations", IntegrationStatusMonitor),
  rbacRoute("/platform-admin/audit-logs", AuditLogs),
  rbacRoute("/platform-admin/profile-admission", ProfileAdmissionView),
  rbacRoute("/platform-admin/audit-logs/control-plane", OperatorControlPlaneAuditSearch),
  // Feature 74 operator-only diagnostics settings (presentation guard; backend gates).
  rbacRoute("/platform-admin/diagnostics", DiagnosticsSettings),
  rbacRoute("/platform-admin/operation-evidence", OperationEvidence),
  rbacRoute("/platform-admin/operation-signals", lazyWithRetry(() => import("@/pages/platform/operator-duties/OperationSignals"), "OperationSignals")),
  rbacRoute("/platform-admin/workflow-evaluation", lazyWithRetry(() => import("@/pages/platform/operator-duties/WorkflowEvaluation"), "WorkflowEvaluation")),
  rbacRoute("/platform-admin/workflow-records", lazyWithRetry(() => import("@/pages/platform/operator-duties/WorkflowRecords"), "WorkflowRecords")),
  rbacRoute("/platform-admin/activity-feed", LiveActivityFeed),
  rbacRoute("/platform-admin/contracts", LicenseContractManagement),
  rbacRoute("/platform-admin/gdpr", GDPRDataExportTools),
  rbacRoute("/platform-admin/performance", PerformanceMetricsDashboard),
  rbacRoute("/platform-admin/ab-testing", ABTestingConsole),
  rbacRoute("/platform-admin/notifications", NotificationCenter),
  rbacRoute("/platform-admin/security", SecurityAuditLog),
  rbacRoute("/platform-admin/reports", CustomReportBuilder),
  rbacRoute("/platform-admin/crm", TenantNotesCRM),
  rbacRoute("/platform-admin/invoices", InvoiceManagement),
  rbacRoute("/platform-admin/plans", SubscriptionPlans),
  rbacRoute("/platform-admin/plan-features", PlanFeatures),
  rbacRoute("/platform-admin/duty-rules", DutyRulesPage),
  rbacRoute("/platform-admin/feature-catalogue", FeatureCatalogue),
  rbacRoute("/platform-admin/profile-claims", ProfileClaimsPanel),
  rbacRoute("/platform-admin/signals", SignalDashboard),
  rbacRoute("/platform-admin/platform-grants", PlatformGrantsPage),
  rbacRoute("/platform-admin/release-control", ReleaseControlPage),
  {
    path: "/platform-admin/settings",
    element: <RoleBasedLayout />,
    children: [
      { index: true, element: createRBACRoute("/platform-admin/settings", Settings, "/settings") },
    ],
  },

  // /platform/* routes
  // Feature 15 US-15.6: release activation (platform operators; backend grants are deny-by-default).
  rbacRoute("/platform/release-activation", ReleaseActivationPage),
  rbacRoute("/platform/release-activation/:profileId", ReleaseActivationPage),
  rbacRoute("/platform/plans", SubscriptionPlans),
  rbacRoute("/platform/system-health", SystemHealthDashboard),
  rbacRoute("/platform/pricing", PricingTiersPage),
  rbacRoute("/platform/subscription-plans", SubscriptionPlansManager),
  rbacRoute("/platform/principal-transfer", PrincipalTransferPage),
  // F-010: register the platform networks cluster (list / create / detail).
  // The /create and detail static segments are registered before :id so they
  // are not shadowed by the dynamic param.
  rbacRoute("/platform/networks", NetworkManagement),
  rbacRoute("/platform/networks/create", NetworkWizard),
  rbacRoute("/platform/networks/:id", NetworkDetail),
  rbacRoute("/platform/coverage", CoverageCensusPage), // Feature 61 FR-007 operator census (read-only)
  // Feature 80: operator security posture (key versions, rotation, release evidence).
  rbacRoute("/platform/security-posture", PlatformSecurityPosture),
  rbacRoute("/platform/saas-lifecycle/subscriptions", SaasSubscriptionConsole),
  rbacRoute("/platform/saas-lifecycle/release-operations", ReleaseOperationsViewer),
  rbacRoute("/platform/job-schedules", JobSchedulesPage),
];
