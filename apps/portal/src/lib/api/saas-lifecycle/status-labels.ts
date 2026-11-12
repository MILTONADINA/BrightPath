/**
 * Text labels for feature 93 states. Status is never carried by colour alone
 * (WCAG 2.2 AA 1.4.1): every chip renders this text, and the tone is only a
 * secondary cue.
 */

import type { ReactivationBlocker } from './types';

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'default';

interface StatusLabel {
  label: string;
  tone: StatusTone;
}

const SUBSCRIPTION_STATUS: Record<string, StatusLabel> = {
  active: { label: 'Active', tone: 'success' },
  trial: { label: 'Trial', tone: 'info' },
  trialing: { label: 'Trial', tone: 'info' },
  payment_pending: { label: 'Payment being confirmed', tone: 'info' },
  past_due: { label: 'Past due', tone: 'warning' },
  suspended: { label: 'Suspended', tone: 'error' },
  cancel_scheduled: { label: 'Cancellation scheduled', tone: 'warning' },
  cancelled: { label: 'Cancelled', tone: 'default' },
  expired: { label: 'Expired', tone: 'default' },
  reactivation_pending: { label: 'Reactivation pending', tone: 'info' },
};

export function subscriptionStatusLabel(status: string): StatusLabel {
  return SUBSCRIPTION_STATUS[status] ?? { label: `Status: ${status.replace(/_/g, ' ')}`, tone: 'default' };
}

const INTENT_STATUS: Record<string, StatusLabel> = {
  pending: { label: 'Pending', tone: 'info' },
  settled: { label: 'Settled', tone: 'success' },
  failed: { label: 'Failed', tone: 'error' },
  indeterminate: { label: 'Being confirmed (indeterminate)', tone: 'warning' },
};

export function collectionIntentStatusLabel(status: string): StatusLabel {
  return INTENT_STATUS[status] ?? { label: `Status: ${status}`, tone: 'default' };
}

/** Statuses the backend accepts for reactivation (saas-reactivation.service.ts). */
export const REACTIVATABLE_STATUSES: readonly string[] = ['cancelled', 'expired', 'suspended'];

/** Minimum rights apply while payment is unresolved (FR-010, O-93-2). */
export const MINIMUM_RIGHTS_STATUSES: readonly string[] = ['past_due', 'suspended'];

export const MINIMUM_RIGHTS_TEXT =
  'You can still sign in, dispute a charge, request your data and contact support.';

const BLOCKER_TEXT: Record<ReactivationBlocker, string> = {
  PROFILE_STALE: 'The release profile that governed the previous term no longer exists. Select new terms first.',
  INDETERMINATE_EFFECT: 'A payment or provider effect is still being confirmed. Reconcile it first.',
  EVIDENCE_EXPIRED: 'Legal or provider evidence has expired. Renew the evidence first.',
  QUOTA_EXCEEDED: 'Students, staff or storage exceed the limits of the new terms.',
  ARTIFACT_INCOMPATIBLE: 'Retained data or artifacts are not compatible with the target release.',
};

export function reactivationBlockerText(blocker: string): string {
  return (BLOCKER_TEXT as Record<string, string>)[blocker] ?? `Blocked: ${blocker}`;
}

const GROUP_LABEL: Record<string, string> = {
  SAAS: 'SaaS lifecycle',
  ACCOUNT_IDENTITY: 'Account and identity',
  RELEASE_CONTROL: 'Release control',
};

export function releaseGroupLabel(group: string): string {
  return GROUP_LABEL[group] ?? group;
}
