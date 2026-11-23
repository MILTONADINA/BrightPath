import { classifyAttempt } from '../common/graph-provider-webhook-delivery-policy-helper';
import { WebhookRetentionService } from './webhook-retention.service';
import {
  makeWebhookPrisma,
  TENANT,
} from '../integrations/testing/webhook-prisma.fixture';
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
  'manual recovery': ['manual_recovery_lease_reclaim'],
};

describe('FR-011 pre-activation matrix covers every listed boundary case', () => {
  const ids = new Set<string>([
    ...PROVIDER_SANDBOX_CASES.map((c) => c.id),
    ...PROVIDER_SANDBOX_DB_CASES,
  ]);

  it.each(Object.entries(FR_011))(
    'FR-011 BP-BLUEPRINT-0462-001 NOT_PROVEN (no plaintext-secret relocation migration exists, so the migration case cannot be exercised): %s is covered',
    (_item, caseIds) => {
      for (const id of caseIds) expect(ids.has(id)).toBe(true);
    },
  );

  it('FR-011 NOT_PROVEN (no plaintext-secret relocation migration or backfill path exists for feature-76 migration step 2) BP-BLUEPRINT-0462-001: only the SQL migration remains DB-only', () => {
    expect([...PROVIDER_SANDBOX_DB_CASES]).toEqual(['migration']);
  });

  it('FR-011 NOT_PROVEN (no plaintext-secret relocation migration or backfill path exists for feature-76 migration step 2) BP-BLUEPRINT-0462-001: NOT_PROVEN migration (no secret-relocation backfill exists to run; it needs a new supabase/migrations file outside backend/src/**)', () => {
    expect(PROVIDER_SANDBOX_DB_CASES).toContain('migration');
  });

  it('FR-011 NOT_PROVEN (no plaintext-secret relocation migration or backfill path exists for feature-76 migration step 2) BP-BLUEPRINT-0462-001: privacy deletion purges payloads, history and key secrets scoped by tenant', async () => {
    const prisma = makeWebhookPrisma();
    await new WebhookRetentionService(prisma as never).purgeTenant(TENANT);
    const scope = { where: { tenant_id: TENANT } };
    expect(prisma.webhook_deliveries.deleteMany).toHaveBeenCalledWith(scope);
    expect(prisma.webhook_outbox.deleteMany).toHaveBeenCalledWith(scope);
    expect(
      prisma.webhook_verification_challenges.deleteMany,
    ).toHaveBeenCalledWith(scope);
    expect(prisma.webhook_signing_keys.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT },
        data: expect.objectContaining({
          secret_encrypted: '',
          state: 'REVOKED',
        }),
      }),
    );
    expect(prisma.webhook_subscriptions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT },
        data: expect.objectContaining({ status: 'REVOKED' }),
      }),
    );
  });

  it('FR-011 NOT_PROVEN (no plaintext-secret relocation migration or backfill path exists for feature-76 migration step 2) BP-BLUEPRINT-0462-001: classifyAttempt policy is pinned (timeout INDETERMINATE, 503 RETRY, 2xx DELIVERED)', () => {
    expect(classifyAttempt({ kind: 'timeout' })).toBe('INDETERMINATE');
    expect(classifyAttempt({ kind: 'response', status: 503 })).toBe('RETRY');
    expect(classifyAttempt({ kind: 'response', status: 200 })).toBe(
      'DELIVERED',
    );
  });

  it('FR-011 NOT_PROVEN (no plaintext-secret relocation migration or backfill path exists for feature-76 migration step 2) BP-BLUEPRINT-0462-001: partial batch retries exactly 1 of 2', () => {
    const c = PROVIDER_SANDBOX_CASES.find((x) => x.id === 'partial_batch')!;
    expect(c.run().reason).toBe('retry_1_of_2');
  });

  it.each(PROVIDER_SANDBOX_CASES.map((c) => [c.id, c]))(
    'FR-011 BP-BLUEPRINT-0462-001 NOT_PROVEN (no plaintext-secret relocation migration exists, so the migration case cannot be exercised): %s yields its expected outcome',
    (_id, c) => {
      const observed = c.run();
      expect(observed.outcome).toBe(c.expected);
      expect(observed.reason.length).toBeGreaterThan(0);
    },
  );
});
