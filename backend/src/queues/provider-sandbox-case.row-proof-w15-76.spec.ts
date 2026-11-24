import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WebhookRetentionService } from './webhook-retention.service';
import {
  makeWebhookPrisma,
  ACTOR,
  TENANT,
} from '../integrations/testing/webhook-prisma.fixture';
import {
  ALLOWED_SANDBOX_ENVIRONMENT,
  PROVIDER_SANDBOX_CASES,
  PROVIDER_SANDBOX_DB_CASES,
} from './provider-sandbox-case.helper';
import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 76 FR-011 row proof (W15).
 *
 * FR-011 makes activation conditional on independent sandbox tests for every
 * named boundary: wrong environment/account/tenant, credential/key rotation,
 * signature canonicalization, replay, SSRF, duplicate/reordered/late
 * callbacks, callback-before-request, timeout after effect, partial batch,
 * rate/quota exhaustion, provider outage, disable/re-enable,
 * subscription/profile revocation, privacy deletion, migration and manual
 * recovery. The in-mount matrix exercises all of them against fixtures and pure
 * policy and the real recorder stores one row per case with its expected and
 * observed outcome, so no case can vanish and no real provider effect is
 * possible. The `migration` case names the feature's migration step 2 (move the
 * stored plaintext `secret` out of the settings JSON into
 * `webhook_signing_keys`); that migration, and any backend backfill path, does
 * not exist in the tree, so the case cannot be exercised and the row stays
 * NOT_PROVEN. The scan below keeps that reason true.
 */

/** The FR-011 list, mapped to the case ids that exercise each named family. */
const FR_011_FAMILIES: Record<string, string[]> = {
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

describe('feature 76 provider webhook delivery row proof (W15)', () => {
  it('BP-BLUEPRINT-0462-001 FR-011 NOT_PROVEN (the migration case has no implementation: no supabase/migrations file or backend path moves the stored plaintext webhook secret into webhook_signing_keys, and adding one is outside backend/src/**): every other named sandbox case is covered and recorded as its expected denial or reconciliation with zero real effects', async () => {
    const prisma = makeWebhookPrisma();
    const recorder = new ProviderSandboxRecorderService(prisma as never);

    // Every FR-011 family is exercised by at least one in-mount case or by the
    // recorded database-only case list; a family with no case fails here.
    // Privacy deletion needs real state, so it is exercised below by the real
    // WebhookRetentionService rather than by a pure matrix entry.
    const serviceCases = ['privacy_deletion'];
    const covered = new Set<string>([
      ...PROVIDER_SANDBOX_CASES.map((c) => c.id),
      ...PROVIDER_SANDBOX_DB_CASES,
      ...serviceCases,
    ]);
    for (const [family, caseIds] of Object.entries(FR_011_FAMILIES)) {
      expect({
        family,
        covered: caseIds.some((id) => covered.has(id)),
      }).toEqual({ family, covered: true });
    }
    expect([...PROVIDER_SANDBOX_DB_CASES]).toEqual(['migration']);

    // Why that single case is unprovable rather than merely DB-only: the
    // feature-76 migration step 2 (relocate the plaintext `secret` from the
    // stored settings JSON into the encrypted signing-key table) has no SQL and
    // no backend backfill, so there is no before/after migration to run.
    const migrationsDir =
      process.env.MIGRATIONS_DIR ??
      join(__dirname, '../../../supabase/migrations');
    const sqlFiles = readdirSync(migrationsDir).filter((name) =>
      name.endsWith('.sql'),
    );
    const touchingKeys = sqlFiles.filter((name) =>
      readFileSync(join(migrationsDir, name), 'utf8').includes(
        'webhook_signing_keys',
      ),
    );
    expect(touchingKeys.length).toBeGreaterThan(0);
    const backfills = touchingKeys.filter((name) =>
      /(INSERT\s+INTO|UPDATE)\s+public\.webhook_signing_keys/i.test(
        readFileSync(join(migrationsDir, name), 'utf8'),
      ),
    );
    expect(backfills).toEqual([]);

    // Each case yields exactly the denial or reconciliation it declares.
    for (const sandboxCase of PROVIDER_SANDBOX_CASES) {
      const observed = sandboxCase.run();
      expect({ id: sandboxCase.id, outcome: observed.outcome }).toEqual({
        id: sandboxCase.id,
        outcome: sandboxCase.expected,
      });
      expect(observed.reason.length).toBeGreaterThan(0);
    }

    // The real recorder runs the matrix in the exact allowed sandbox and stores
    // one tenant-scoped row per case: expected, observed, matched, no effect.
    const run = await recorder.runAndRecord(
      TENANT,
      ACTOR,
      ALLOWED_SANDBOX_ENVIRONMENT,
    );
    expect(run).toEqual({
      run_id: expect.any(String),
      cases: PROVIDER_SANDBOX_CASES.length,
      mismatches: [],
    });
    expect(
      prisma.provider_sandbox_case_records.createMany,
    ).toHaveBeenCalledTimes(1);
    const data = prisma.provider_sandbox_case_records.createMany.mock
      .calls[0][0].data as Record<string, unknown>[];
    expect(data).toHaveLength(PROVIDER_SANDBOX_CASES.length);
    expect(new Set(data.map((row) => row.case_id))).toEqual(
      new Set(PROVIDER_SANDBOX_CASES.map((c) => c.id)),
    );
    for (const row of data) {
      expect(row.tenant_id).toBe(TENANT);
      expect(row.environment).toBe(ALLOWED_SANDBOX_ENVIRONMENT);
      expect(row.real_effect).toBe(false);
      expect(row.matched).toBe(true);
      expect(row.expected_outcome).toBe(row.observed_outcome);
      expect(String(row.reason_class).length).toBeGreaterThan(0);
    }

    // Any environment other than the exact allowed sandbox is refused before a
    // single case runs and nothing else is recorded.
    await expect(
      recorder.runAndRecord(TENANT, ACTOR, 'live'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.WEBHOOK_NOT_ADMITTED },
    });
    expect(
      prisma.provider_sandbox_case_records.createMany,
    ).toHaveBeenCalledTimes(1);

    // Privacy deletion: the real retention service purges every webhook store
    // for the tenant and never across tenants.
    await new WebhookRetentionService(prisma as never).purgeTenant(TENANT);
    const scoped = { where: { tenant_id: TENANT } };
    expect(prisma.webhook_deliveries.deleteMany).toHaveBeenCalledWith(scoped);
    expect(prisma.webhook_outbox.deleteMany).toHaveBeenCalledWith(scoped);
    expect(
      prisma.webhook_verification_challenges.deleteMany,
    ).toHaveBeenCalledWith(scoped);
    expect(prisma.webhook_signing_keys.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: scoped.where }),
    );
  });
});
