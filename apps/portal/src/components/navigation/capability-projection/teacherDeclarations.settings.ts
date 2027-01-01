/** P1-56: The shared settings screen.
 * Each name is an operation the screen can call, with the requirement the release
 * catalogue gives it (null: uncatalogued); opens lists the ones the screen cannot
 * show anything without. Checked against source and catalogue by
 * src/tests/portal-navigation/teacherEntries.declarations.test.ts and
 * src/tests/wave-e/opening-operations.test.ts.
 */
import type { EntryDeclarations } from './teacherEntries.types';

export const SETTINGS_DECLARATIONS: EntryDeclarations = {
  '/settings': {
    screen: 'pages/Settings.tsx',
    opens: [
      'BillingPlansController_getActivePlan',
    ],
    operations: {
      AnalyticsActivityController_getActivityFeed: null,
      AnalyticsMetricsController_calculateRealTimeUsage: null,
      AnalyticsMetricsController_fetchValidationRules: null,
      AnalyticsMetricsController_updateValidationRules: null,
      AuthController_checkPermission: null,
      BackupController_exportData: null,
      BackupController_getStatus: null,
      BillingPlansController_getActivePlan: null,
      BillingPlansController_getPlanTier: null,
      BillingUpgradeRequestsController_create: null,
      EntitlementsController_getEntitlementsForTenant: null,
      EntitlementsQuotaController_logDenial: null,
      EntitlementsSubscriptionController_getActivePlans: null,
      EntitlementsSubscriptionController_getPlanFeatures: null,
      EntitlementsSubscriptionController_getTenantSubscription: null,
      FinanceGatewaySettingsController_getMpesa: null,
      FinanceGatewaySettingsController_getStripe: null,
      FinanceGatewaySettingsController_setMpesa: null,
      FinanceGatewaySettingsController_setStripe: null,
      FinanceGatewaySettingsController_testMpesa: null,
      FinanceGatewaySettingsController_testStripe: null,
      HodController_capabilities: null,
      NotificationPreferencesController_getMyPreferences: null,
      NotificationPreferencesController_saveMyPreferences: null,
      OrganizationBillingController_cancelTransfer: null,
      OrganizationBillingController_upgradePlan: null,
      OrganizationConfigController_getCountryPreset: null,
      OrganizationController_getSchoolBasic: null,
      OrganizationReferenceController_getCountryPresets: null,
      OrganizationSchoolController_updateSchool: null,
      PlanTemplatesController_findAll: null,
      PlatformAdminController_getTransferRequests: null,
      SchoolRenameController_rename: null,
      SecurityController_terminateAllMySessions: null,
      SecurityController_terminateMyOtherSessions: null,
      SecurityController_terminateSession: null,
      SecurityEventsController_logEvent: null,
      SecurityOnpremController_getCurrentSession: null,
      SecurityOnpremController_getSessionDetails: null,
      SecurityPreferencesController_getPreferences: null,
      SecurityPreferencesController_updatePreferences: null,
      SettingsDataPrivacyController_requestDeletion: null,
      SettingsIntegrationsController_findSmsSettings: null,
      SettingsIntegrationsController_findWhatsappSettings: null,
      SettingsIntegrationsController_upsertSmsSettings: null,
      SettingsIntegrationsController_upsertWhatsappSettings: null,
      SettingsSystemController_upsertSystem: null,
      'UNPUBLISHED GET /settings/system/backup_frequency': null,
      UsersController_getMyProfile: null,
      UsersController_updateMyProfile: null,
      UxJourneysCapabilitiesController_project: null,
    },
  },
};
