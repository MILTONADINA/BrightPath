import {
  PROVIDER_SANDBOX_CASES,
  PROVIDER_SANDBOX_DB_CASES,
} from './provider-sandbox-case.helper';

/** The FR-011 list, mapped to the case ids that exercise each item. */
const FR_011: Record<string, string[]> = {
  'wrong environment/account/tenant': [
    'wrong_environment',
    'wrong_account',
    'wrong_tenant',
  ],
  'credential/key rotation': ['key_rotation_overlap'],
  'signature canonicalization': ['signature_canonicalization'],
  replay: ['replay'],
  SSRF: ['ssrf_metadata'],
  'duplicate/reordered/late callbacks': [
    'duplicate_callback',
    'reordered_or_late_callback',
  ],
  'callback-before-request': ['callback_before_request'],
  'timeout after effect': ['timeout_after_effect'],
  'partial batch': ['partial_batch'],
  'rate/quota exhaustion': ['quota_exhaustion'],
  'provider outage': ['provider_outage'],
  'disable/re-enable': ['disable_reenable'],
  'subscription/profile revocation': ['subscription_revocation'],
  'privacy deletion': ['privacy_deletion'],
  migration: ['migration'],
  'manual recovery': ['manual_recovery_lease_reclaim'],
};

describe('FR-011 pre-activation matrix covers every listed boundary case', () => {
  const ids = new Set<string>([
    ...PROVIDER_SANDBOX_CASES.map((c) => c.id),
    ...PROVIDER_SANDBOX_DB_CASES,
  ]);

  it.each(Object.entries(FR_011))(
    'FR-011 BP-BLUEPRINT-0462-001: %s is covered',
    (_item, caseIds) => {
      for (const id of caseIds) expect(ids.has(id)).toBe(true);
    },
  );

  it.each(PROVIDER_SANDBOX_CASES.map((c) => [c.id, c]))(
    'FR-011 BP-BLUEPRINT-0462-001: %s yields its expected outcome',
    (_id, c) => {
      const observed = c.run();
      expect(observed.outcome).toBe(c.expected);
      expect(observed.reason.length).toBeGreaterThan(0);
    },
  );
});
