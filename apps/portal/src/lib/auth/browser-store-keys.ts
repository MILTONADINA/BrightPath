/** Closed non-credential names. Physical keys and lifetimes are migration-stable. */
export const BROWSER_KEYS = {
  cookieConsent: ['local', 'cookie-consent'],
  cookiePreferences: ['local', 'cookie-preferences'],
  highContrast: ['local', 'high-contrast'],
  setupChecklistDismissed: ['local', 'brightpath_setup_checklist_dismissed'],
  onboardingBannerDismissed: ['session', 'onboarding_banner_dismissed'],
  accessibilityPreferences: ['local', 'accessibility-preferences'],
  environmentSetupDismissed: ['local', 'envBannerDismissed'],
  colorMode: ['local', 'brightpath-color-mode'],
  analyticsSessionId: ['session', 'analytics_session_id'],
  correlationId: ['session', 'correlationId'],
  darkModeStyle: ['local', 'dark_mode_style'],
  bulkImportJob: ['windowSession', 'brightpath:bulk-import:active-job'],
  studentImportResume: ['session', 'brightpath:student-import:resume'],
  rosterBatchResume: ['windowSession', 'brightpath.feature96.rosterBatch.resume'],
  forceRefreshed: ['windowSession', 'page-has-been-force-refreshed'],
  custodyQuarantine: ['optionalLocal', 'bp.custody.quarantine.v1'],
  pendingLogout: ['optionalSession', 'bp.web-session.pending-logout'],
  pendingRefresh: ['optionalSession', 'bp.web-session.pending-refresh-until'],
  supportSessionId: ['session', 'impersonation_session_id'],
  supportTargetName: ['session', 'impersonation_target_name'],
  supportExpiresAt: ['session', 'impersonation_expires_at'],
  supportEndIntent: ['session', 'impersonation_end_intent'],
} as const;
export type BrowserKey = keyof typeof BROWSER_KEYS;
export type TourPreferenceKey =
  'guided-tour-completed' | 'feature-tour-completed' | 'onboarding-tour-completed';
export type ThemePreferenceKey = 'vite-ui-theme' | 'school-hub-theme';
export type StoreArea = 'localStorage' | 'sessionStorage';
export interface BrowserEntry {
  getItem(): string | null;
  setItem(value: string): void;
  removeItem(): void;
}
export interface BrowserDraftScope {
  readonly principalId: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly workflowId: string;
}
export const custodyPhysicalKey = (scope: BrowserDraftScope): string =>
  'bp-custody:' +
  [scope.workflowId, scope.principalId, scope.tenantId, scope.organizationId]
    .map(encodeURIComponent)
    .join(':');
