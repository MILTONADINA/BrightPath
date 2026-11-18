/**
 * Feature 73 [View: Portal integrations settings] — status model and copy.
 *
 * The status shown for every integration comes from the backend's secret-free
 * projection (`custody_status`), never from the URL and never from the
 * browser. Anything the backend does not name as admitted is a candidate
 * with no connect or enable control (FR-019, deny by default).
 */

/** Delegated-OAuth providers whose ceremony is owned by NestJS (FR-001..FR-005). */
export const DELEGATED_OAUTH_PROVIDERS = ['google_classroom', 'microsoft_teams', 'zoom'] as const;
export type DelegatedOAuthProvider = (typeof DELEGATED_OAUTH_PROVIDERS)[number];

export function isDelegatedOAuthProvider(provider: string): provider is DelegatedOAuthProvider {
  return (DELEGATED_OAUTH_PROVIDERS as readonly string[]).includes(provider);
}

/** Row returned by `GET /integrations` (no secrets, no tokens). */
export interface IntegrationProjection {
  id: string;
  provider: string;
  integration_type?: string | null;
  is_active: boolean | null;
  last_synced_at?: string | null;
  /** Projected decision status; absent or unknown means candidate. */
  custody_status?: string | null;
}

export type IntegrationDisplayStatus =
  | 'NOT_CONFIGURED'
  | 'CANDIDATE'
  | 'SANDBOX'
  | 'LIVE'
  | 'NEEDS_REAUTH'
  | 'DISABLED';

/**
 * Map the backend projection to a display status. Only ENABLED and SANDBOX
 * decisions are admitted; LIVE_PENDING_RELEASE, CANDIDATE, a missing value or
 * any unknown value is a candidate (FR-021: nothing claims Live without the
 * backend saying ENABLED).
 */
export function displayStatus(row: IntegrationProjection): IntegrationDisplayStatus {
  const connected = row.is_active === true;
  switch (row.custody_status) {
    case 'ENABLED':
      return connected ? 'LIVE' : 'NOT_CONFIGURED';
    case 'SANDBOX':
      return connected ? 'SANDBOX' : 'NOT_CONFIGURED';
    case 'NEEDS_REVALIDATION':
      return 'NEEDS_REAUTH';
    case 'DISABLED':
      return 'DISABLED';
    default:
      return 'CANDIDATE';
  }
}

/** A connect (or reconnect) control exists only for an admitted delegated provider. */
export function canConnect(row: IntegrationProjection): boolean {
  if (!isDelegatedOAuthProvider(row.provider)) return false;
  const status = displayStatus(row);
  return status === 'NOT_CONFIGURED' || status === 'NEEDS_REAUTH';
}

/** Disconnect is containment (FR-014): offered for any connected delegated provider. */
export function canDisconnect(row: IntegrationProjection): boolean {
  return isDelegatedOAuthProvider(row.provider) && row.is_active === true;
}

export type ChipColor = 'default' | 'success' | 'info' | 'warning' | 'error';

/** Status chips always carry text; colour is supplementary (WCAG 1.4.1). */
export const STATUS_CHIP: Record<IntegrationDisplayStatus, { label: string; color: ChipColor }> = {
  NOT_CONFIGURED: { label: 'Not configured', color: 'default' },
  CANDIDATE: { label: 'Candidate (no approved contract)', color: 'default' },
  SANDBOX: { label: 'Sandbox', color: 'info' },
  LIVE: { label: 'Live', color: 'success' },
  NEEDS_REAUTH: { label: 'Needs re-authorization', color: 'warning' },
  DISABLED: { label: 'Disabled by operator', color: 'error' },
};

const PROVIDER_NAMES: Record<string, string> = {
  google_classroom: 'Google Classroom',
  microsoft_teams: 'Microsoft Teams',
  zoom: 'Zoom',
};

export function providerName(provider: string): string {
  return PROVIDER_NAMES[provider] ?? provider.replace(/_/g, ' ');
}

/** Message catalogue for this view (English only in V1; no concatenated sentences). */
export const MESSAGES = {
  title: 'Integrations',
  subtitle: 'Connections between your school and outside services.',
  loading: 'Loading integrations',
  empty: 'No integrations are available for your school',
  loadError: 'We could not load your integrations. Check your connection and try again.',
  retry: 'Retry',
  deniedTitle: 'You do not have access to integration settings',
  deniedBody: 'Ask your school administrator if you need to manage integrations.',
  offline: 'You are offline. Integration settings need a connection, so all controls are turned off.',
  availableHeading: 'Integrations',
  candidatesHeading: 'Not available for your school',
  candidateBody: 'This connection is not available for your school yet.',
  disabledBody: 'An operator has turned this integration off. Contact support to turn it back on.',
  connect: 'Connect',
  reconnect: 'Reconnect',
  disconnect: 'Disconnect',
  cancel: 'Cancel',
  accountLabel: 'Provider account',
  accountHelp: 'The account at the provider you are connecting, for example the school admin email.',
  connectTitle: 'Connect integration',
  connectBody: 'You will leave BrightPath to sign in at the provider, then return to this page.',
  connectContinue: 'Continue to provider',
  connectError: 'This connection is not available right now. Start again from this page.',
  disconnectTitle: 'Disconnect integration',
  disconnectBody:
    'Disconnecting deletes the stored connection for your school. Every feature that uses this integration stops until someone connects it again.',
  disconnectConfirm: 'Disconnect',
  disconnectError: 'We could not disconnect this integration. Try again.',
  disconnected: 'Integration disconnected.',
  lastSynced: 'Last synced',
} as const;
