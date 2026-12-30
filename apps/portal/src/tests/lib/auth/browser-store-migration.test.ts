import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserStore, browserPurge, type BrowserKey } from '@/lib/auth/durable-auth-storage';

const fixedKeys: ReadonlyArray<readonly [BrowserKey, 'local' | 'session', string]> = [
  ['cookieConsent', 'local', 'cookie-consent'],
  ['cookiePreferences', 'local', 'cookie-preferences'],
  ['highContrast', 'local', 'high-contrast'],
  ['setupChecklistDismissed', 'local', 'brightpath_setup_checklist_dismissed'],
  ['onboardingBannerDismissed', 'session', 'onboarding_banner_dismissed'],
  ['accessibilityPreferences', 'local', 'accessibility-preferences'],
  ['environmentSetupDismissed', 'local', 'envBannerDismissed'],
  ['colorMode', 'local', 'brightpath-color-mode'],
  ['analyticsSessionId', 'session', 'analytics_session_id'],
  ['correlationId', 'session', 'correlationId'],
  ['darkModeStyle', 'local', 'dark_mode_style'],
  ['bulkImportJob', 'session', 'brightpath:bulk-import:active-job'],
  ['studentImportResume', 'session', 'brightpath:student-import:resume'],
  ['rosterBatchResume', 'session', 'brightpath.feature96.rosterBatch.resume'],
  ['forceRefreshed', 'session', 'page-has-been-force-refreshed'],
  ['custodyQuarantine', 'local', 'bp.custody.quarantine.v1'],
  ['pendingLogout', 'session', 'bp.web-session.pending-logout'],
  ['supportSessionId', 'session', 'impersonation_session_id'],
];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('P35 single browser-store owner migration compatibility', () => {
  it.each(fixedKeys)(
    'preserves the physical key, lifetime and bytes for %s',
    (logical, area, key) => {
      const store = area === 'local' ? localStorage : sessionStorage;
      const other = area === 'local' ? sessionStorage : localStorage;
      expect(browserStore.getItem(logical)).toBeNull();
      store.setItem(key, '{not-json\nα}');
      expect(browserStore.getItem(logical)).toBe('{not-json\nα}');
      browserStore.setItem(logical, 'false');
      expect(store.getItem(key)).toBe('false');
      expect(other.getItem(key)).toBeNull();
      browserStore.removeItem(logical);
      expect(store.getItem(key)).toBeNull();
    }
  );

  it('builds each scoped key inside the owner without rewriting parameters', () => {
    const entries = [
      [browserStore.userTours('user/a:b'), localStorage, 'brightpath_tours_user/a:b'],
      [
        browserStore.onboardingDraft('u/a', 'school_admin'),
        localStorage,
        'onboarding_draft_u/a_school_admin',
      ],
      [
        browserStore.refundIntent('pay/a', '1.00'),
        sessionStorage,
        'brightpath:stripe-refund:pay/a:1.00',
      ],
      [
        browserStore.attendanceIntent('session/a'),
        sessionStorage,
        'bp.attendance.commit-intent.session/a',
      ],
      [browserStore.exitIntent('item:a'), sessionStorage, 'bp.employment.exit-item.item:a'],
      [
        browserStore.custodyDraft({
          principalId: 'u/a',
          tenantId: 't:a',
          organizationId: 's',
          workflowId: 'w',
        }),
        localStorage,
        'bp-custody:w:u%2Fa:t%3Aa:s',
      ],
      [browserStore.examView('exam_periods'), localStorage, 'bp.tertiaryExamView.v1:exam_periods'],
      [browserStore.auditQueue(), localStorage, 'brightpath_security_audit_queue_v1'],
      [browserStore.tour('onboarding-tour-completed'), localStorage, 'onboarding-tour-completed'],
    ] as const;
    for (const [entry, store, key] of entries) {
      expect(entry).toBeTruthy();
      entry?.setItem('same bytes');
      expect(store.getItem(key)).toBe('same bytes');
      expect(entry?.getItem()).toBe('same bytes');
      expect(entry).not.toHaveProperty('key');
      expect(entry).not.toHaveProperty('length');
      entry?.removeItem();
      expect(store.getItem(key)).toBeNull();
    }
  });

  it('does not silently acknowledge a quota failure on a required preference', () => {
    const quota = new DOMException('quota', 'QuotaExceededError');
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw quota;
    });
    expect(() => browserStore.setItem('colorMode', 'dark')).toThrow(quota);
  });

  it('rejects unknown logical and physical credential keys at runtime too', () => {
    for (const key of [
      'refresh_token',
      'sb-project-auth-token',
      'impersonation_token',
      '__proto__',
    ]) {
      expect(() => Reflect.apply(browserStore.setItem, browserStore, [key, 'synthetic'])).toThrow(
        'Unapproved browser key'
      );
      expect(localStorage.getItem(key)).toBeNull();
      expect(sessionStorage.getItem(key)).toBeNull();
    }
    expect(() => Reflect.apply(browserStore.tour, browserStore, ['refresh_token'])).toThrow(
      'Unapproved tour key'
    );
    expect(() => Reflect.apply(browserStore.theme, browserStore, ['refresh_token'])).toThrow(
      'Unapproved theme key'
    );
  });

  it('keeps SSR/absent optional storage and required-storage failure semantics', () => {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('localStorage', undefined);
    vi.stubGlobal('sessionStorage', undefined);
    expect(browserStore.attendanceIntent('s')).toBeNull();
    expect(browserStore.exitIntent('i')).toBeNull();
    expect(browserStore.examView('exam_timetable')).toBeNull();
    expect(
      browserStore.custodyDraft({
        workflowId: 'w',
        principalId: 'u',
        tenantId: 't',
        organizationId: 's',
      })
    ).toBeUndefined();
    expect(browserStore.getItem('pendingLogout')).toBeNull();
    expect(() => browserStore.setItem('pendingLogout', '1')).not.toThrow();
    expect(() => browserStore.getItem('colorMode')).toThrow();
    expect(() => browserStore.auditQueue()).toThrow(
      'Durable security-audit storage is unavailable'
    );
  });

  it('purges credential carriers without offering a credential read/write operation', () => {
    localStorage.setItem('sb-project-auth-token', 'synthetic');
    sessionStorage.setItem('impersonation_token', 'synthetic');
    localStorage.setItem('brightpath-color-mode', 'dark');
    expect(browserPurge.legacyCredentials()).toBe(2);
    expect(localStorage.getItem('sb-project-auth-token')).toBeNull();
    expect(sessionStorage.getItem('impersonation_token')).toBeNull();
    expect(localStorage.getItem('brightpath-color-mode')).toBe('dark');
  });
});
