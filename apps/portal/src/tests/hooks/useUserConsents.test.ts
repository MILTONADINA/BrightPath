import { describe, it, expect } from 'vitest';
import { deriveConsentStatuses } from '@/hooks/useUserConsents';
import { CONSENT_DEFINITIONS } from '@/lib/constants/consents';
import type { UserConsentRow } from '@/lib/api/userConsents';

function row(overrides: Partial<UserConsentRow>): UserConsentRow {
  return {
    id: Math.random().toString(36).slice(2),
    user_id: 'u1',
    tenant_id: null,
    purpose: 'privacy_policy',
    version: '2026-05-29',
    accepted: true,
    accepted_at: '2026-05-29T00:00:00Z',
    ip_address: null,
    created_at: '2026-05-29T00:00:00Z',
    ...overrides,
  };
}

const currentPrivacyVersion = CONSENT_DEFINITIONS.find((c) => c.purpose === 'privacy_policy')!.version;

describe('deriveConsentStatuses', () => {
  it('returns one status per defined consent purpose', () => {
    const statuses = deriveConsentStatuses([]);
    expect(statuses).toHaveLength(CONSENT_DEFINITIONS.length);
  });

  it('reports no current consent when history is empty', () => {
    const statuses = deriveConsentStatuses([]);
    expect(statuses.length).toBeGreaterThan(0);
    statuses.forEach((s) => {
      expect(s.current).toBeNull();
      expect(s.accepted).toBe(false);
      expect(s.outdated).toBe(false);
    });
  });

  it('uses the newest row per purpose (history is newest-first)', () => {
    const history = [
      row({ purpose: 'privacy_policy', accepted: false, accepted_at: '2026-06-02T00:00:00Z' }),
      row({ purpose: 'privacy_policy', accepted: true, accepted_at: '2026-05-29T00:00:00Z' }),
    ];
    const privacy = deriveConsentStatuses(history).find((s) => s.definition.purpose === 'privacy_policy')!;
    // newest row is the withdrawal
    expect(privacy.accepted).toBe(false);
    expect(privacy.current?.accepted_at).toBe('2026-06-02T00:00:00Z');
  });

  it('marks an accepted-but-old version as outdated', () => {
    const history = [
      row({ purpose: 'privacy_policy', accepted: true, version: '2020-01-01' }),
    ];
    const privacy = deriveConsentStatuses(history).find((s) => s.definition.purpose === 'privacy_policy')!;
    expect(privacy.accepted).toBe(true);
    expect(privacy.outdated).toBe(true);
  });

  it('does not mark a current-version acceptance as outdated', () => {
    const history = [
      row({ purpose: 'privacy_policy', accepted: true, version: currentPrivacyVersion }),
    ];
    const privacy = deriveConsentStatuses(history).find((s) => s.definition.purpose === 'privacy_policy')!;
    expect(privacy.accepted).toBe(true);
    expect(privacy.outdated).toBe(false);
  });
});
