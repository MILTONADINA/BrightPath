import { describe, expect, it } from 'vitest';
import { BROWSER_KEYS } from '@/lib/auth/browser-store-keys';
import { isPrivateStorageKey } from './local-private-state';

// Deliberate exceptions: device preferences, non-identifying operational flags,
// and non-payload custody metadata. Pending logout MUST survive until confirmed.
const NON_PRIVATE = new Set([
  'cookieConsent', 'cookiePreferences', 'highContrast', 'accessibilityPreferences',
  'environmentSetupDismissed', 'colorMode', 'darkModeStyle', 'forceRefreshed',
  'custodyQuarantine', 'pendingLogout',
]);

describe('INV-SEC-251 the browser-store catalogue has complete logout classification', () => {
  it.each(Object.entries(BROWSER_KEYS))('classifies %s deliberately', (logical, [, physical]) => {
    expect(isPrivateStorageKey(physical)).toBe(!NON_PRIVATE.has(logical));
  });

  it.each([
    'brightpath_tours_user-a', 'onboarding_draft_user-a_teacher',
    'brightpath:stripe-refund:payment-a:1.00', 'bp.attendance.commit-intent.session-a',
    'bp.employment.exit-item.item-a', 'bp.tertiaryExamView.v1:exam_periods',
    'bp.tertiaryExamView.v1:exam_timetable', 'authContext_roles_user-a',
    'guided-tour-completed', 'feature-tour-completed', 'onboarding-tour-completed',
  ])('purges principal/resource-bound dynamic key %s', (physical) => {
    expect(isPrivateStorageKey(physical)).toBe(true);
  });
});
