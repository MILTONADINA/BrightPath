/**
 * Integration status derivation for the Settings → Integrations tab.
 *
 * INV-TRUTH-002: a status badge must be derived from tenant state, never
 * declared. This module holds the two halves of that:
 *
 *  1. `deriveIntegrationStatus` — the rule shared with /admin/integrations
 *     (pages/admin/Integrations.tsx): holding credentials is NOT the same as
 *     accepting traffic, so a configured-but-switched-off gateway is its own
 *     state rather than "Active".
 *  2. `UNAVAILABLE_INTEGRATIONS` — the entries the platform advertises but does
 *     not yet ship any tenant-scoped configuration for. There is no record to
 *     read for them, so they report "Not available yet" and offer no control.
 *     Rendering them as "Active" with an ON toggle (the previous behaviour) told
 *     every tenant that AI Notes / AI Homework / AI Quiz were live for them.
 */

export type IntegrationStatus =
  /** Configured AND switched on server-side: traffic would actually flow. */
  | 'active'
  /** Credentials stored, but the tenant has sending/collection switched off. */
  | 'off'
  /** No credentials stored for this tenant. */
  | 'not_connected'
  /** The platform ships no configuration for this integration yet. */
  | 'unavailable';

/**
 * Derive a connected integration's status from its settings row.
 *
 * `configured` comes from the backend's write-only-secret view (`is_configured`)
 * and `enabled` from the canonical enablement flag (`is_enabled` for the M-Pesa
 * gateway row, `is_active` for the SMS/WhatsApp provider rows). Both are read
 * with `!!` so a backend that omits the field fails CLOSED — an absent
 * enablement flag reads as "off", never as "active".
 */
export function deriveIntegrationStatus(
  settings: { is_configured?: boolean | null } | null | undefined,
  enabled: boolean | null | undefined,
): IntegrationStatus {
  if (!settings?.is_configured) return 'not_connected';
  return enabled ? 'active' : 'off';
}

/** Human label for a status badge. Never says "Active" without evidence. */
export function integrationStatusLabel(status: IntegrationStatus): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'off':
      return 'Connected · switched off';
    case 'unavailable':
      return 'Not available yet';
    default:
      return 'Not connected';
  }
}

export interface IntegrationDescriptor {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
}

/**
 * Integrations with NO tenant-scoped backend: no settings endpoint, no
 * enablement flag, nothing to read. They are listed so admins can see what is
 * on the roadmap, and are explicitly reported as unavailable rather than given
 * an invented status.
 */
export const UNAVAILABLE_INTEGRATIONS: IntegrationDescriptor[] = [
  { id: 'ai_notes', name: 'AI Notes Generator', description: 'Generate study notes from course materials using AI', icon: '📝', category: 'AI Tools' },
  { id: 'ai_homework', name: 'AI Homework Creator', description: 'Create homework assignments with AI assistance', icon: '✏️', category: 'AI Tools' },
  { id: 'ai_quiz', name: 'AI Quiz Generator', description: 'Generate quizzes and assessments automatically', icon: '🎯', category: 'AI Tools' },
  { id: 'ai_grading', name: 'AI Grading Assistant', description: 'Assist with grading and feedback generation', icon: '📊', category: 'AI Tools' },
  { id: 'google_workspace', name: 'Google Workspace', description: 'Connect Google Drive, Classroom, Calendar & Meet', icon: '🔵', category: 'Productivity' },
  { id: 'microsoft_365', name: 'Microsoft 365', description: 'Connect Teams, OneDrive, Outlook & SharePoint', icon: '🟦', category: 'Productivity' },
  { id: 'google_classroom', name: 'Google Classroom', description: 'Sync with Google Classroom', icon: '🎓', category: 'Education' },
  { id: 'zoom', name: 'Zoom', description: 'Schedule and manage virtual classes', icon: '🎥', category: 'Education' },
];

/** The integrations that DO have a tenant-scoped settings row to read. */
export const CONNECTED_INTEGRATIONS: IntegrationDescriptor[] = [
  { id: 'mpesa', name: 'M-Pesa', description: 'Accept mobile money payments from parents', icon: '💳', category: 'Payments' },
  { id: 'africas_talking', name: 'SMS Gateway', description: 'Send SMS notifications to parents and staff', icon: '📱', category: 'Communication' },
  { id: 'whatsapp', name: 'WhatsApp Business', description: 'Send WhatsApp messages to parents', icon: '💬', category: 'Communication' },
];

/** Where a connected integration is actually configured. */
export const INTEGRATION_SETTINGS_ROUTE = '/admin/integrations';
