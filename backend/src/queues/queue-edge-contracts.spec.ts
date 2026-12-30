import { InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  assertImportJobResult,
  importAuditFromPayload,
} from './import-job-result';
import { nextRunAfter } from './job-backoff';
import { JobResultService } from './job-result.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { QUEUE_NAMES } from './queue.constants';
import { assertReportDeliveryResult } from './report-delivery-result';
import { readBoundedText } from './processors/bounded-download.helper';
import { DomainException } from '../common/errors/domain.exception';
import {
  ACTOR,
  TENANT,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';
import { PROVIDER_SANDBOX_CASES } from './provider-sandbox-case.helper';
import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';
import { planFires as planFires95 } from './job-schedule-tick.helper';

describe('queue durable-result edge contracts', () => {
  it('rejects absent import results, absent payloads, and unsupported entity types', () => {
    expect(() => assertImportJobResult(null)).toThrow(
      'Import processor returned no result',
    );
    expect(() => importAuditFromPayload([])).toThrow(
      'Completed import job has no durable payload',
    );
    expect(() =>
      importAuditFromPayload({
        entityType: 'guardians',
        result: { success: 0, failed: 0, errors: [] },
      }),
    ).toThrow('Completed import job has an invalid entity type');
  });

  it('uses the documented email and SMS retry schedules (as the full-jitter ceiling)', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const top = () => 1;
    expect(nextRunAfter(QUEUE_NAMES.EMAIL, 3, top).getTime()).toBe(1_008_000);
    expect(nextRunAfter(QUEUE_NAMES.SMS, 9, top).getTime()).toBe(1_005_000);
    jest.restoreAllMocks();
  });

  it('rejects a structurally incomplete report delivery result', () => {
    expect(() =>
      assertReportDeliveryResult({ count: 1, urls: [], files: [] }),
    ).toThrow(InternalServerErrorException);
  });

  it('fails a persisted report job that lost its class authorization scope', async () => {
    const prisma = {
      job_queue: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: 'completed',
          payload: null,
          last_error: null,
          organization_id: null,
        }),
      },
      // FR-011: the caller holds a tenant-wide jobs.report_result.read row, so
      // the request reaches the persisted job and its missing class scope.
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
    } as unknown as PrismaService;
    await expect(
      new JobResultService(prisma).getReportResult(
        'job-1',
        'tenant-1',
        'user-1',
        [],
      ),
    ).rejects.toThrow('missing its class authorization scope');
  });

  it('ignores an empty stream chunk without treating the download as complete', async () => {
    const read = jest
      .fn()
      .mockResolvedValueOnce({ done: false })
      .mockResolvedValueOnce({ done: true });
    const cancel = jest.fn();
    await expect(
      readBoundedText({
        headers: { get: jest.fn().mockReturnValue(null) },
        body: { getReader: () => ({ read, cancel }) },
      }),
    ).resolves.toBe('');
    expect(read).toHaveBeenCalledTimes(2);
    expect(cancel).not.toHaveBeenCalled();
  });

  // Feature 76 US-76.4 (BP-BLUEPRINT-0462-AC-001, D3 anchor): every sandbox
  // case is recorded as its own row with expected and observed outcome, and
  // no case may cause a real effect.
  it('records each sandbox denial and reconciliation for account substitution, callback-before-request, replay, quota exhaustion and revocation', async () => {
    const prisma = makeWebhookPrisma();
    const recorder = new ProviderSandboxRecorderService(prisma as never);

    const summary = await recorder.runAndRecord(TENANT, ACTOR, 'sandbox');
    expect(summary.cases).toBe(PROVIDER_SANDBOX_CASES.length);
    expect(summary.mismatches).toEqual([]);

    expect(
      prisma.provider_sandbox_case_records.createMany,
    ).toHaveBeenCalledTimes(1);
    const rows = prisma.provider_sandbox_case_records.createMany.mock
      .calls[0][0].data as Array<Record<string, unknown>>;
    expect(rows).toHaveLength(PROVIDER_SANDBOX_CASES.length);
    expect(new Set(rows.map((r) => r.case_id)).size).toBe(rows.length);
    expect(new Set(rows.map((r) => r.run_id)).size).toBe(1);
    for (const row of rows) {
      expect(row).toMatchObject({
        tenant_id: TENANT,
        environment: 'sandbox',
        recorded_by: ACTOR,
        real_effect: false,
        matched: true,
      });
    }

    const byCase = (id: string) => rows.find((r) => r.case_id === id);
    // Account substitution is denied.
    expect(byCase('wrong_account')).toMatchObject({
      expected_outcome: 'DENIED',
      observed_outcome: 'DENIED',
      reason_class: 'wrong_account',
    });
    // A callback that arrives before its request is parked and reconciled.
    expect(byCase('callback_before_request')).toMatchObject({
      expected_outcome: 'RECONCILED',
      observed_outcome: 'RECONCILED',
      reason_class: 'parked_until_request',
    });
    // A replayed (stale) signature is denied.
    expect(byCase('replay')).toMatchObject({
      expected_outcome: 'DENIED',
      observed_outcome: 'DENIED',
      reason_class: 'stale_timestamp',
    });
    // Quota exhaustion applies backpressure instead of dropping.
    expect(byCase('quota_exhaustion')).toMatchObject({
      expected_outcome: 'DENIED',
      observed_outcome: 'DENIED',
      reason_class: 'quota_backpressure',
    });
    // A revoked subscription is skipped and recorded.
    expect(byCase('subscription_revocation')).toMatchObject({
      expected_outcome: 'DENIED',
      observed_outcome: 'DENIED',
      reason_class: 'revoked',
    });

    // A mismatching case is reported by id, not hidden in an aggregate.
    const drifted = await recorder.runAndRecord(TENANT, ACTOR, 'sandbox', [
      {
        id: 'drift',
        expected: 'DENIED',
        run: () => ({ outcome: 'RECONCILED', reason: 'allowed' }),
      },
    ]);
    expect(drifted.mismatches).toEqual(['drift']);

    // Any environment other than the exact sandbox is refused before a case runs.
    const run = jest.fn(() => ({ outcome: 'DENIED' as const, reason: 'x' }));
    prisma.provider_sandbox_case_records.createMany.mockClear();
    await expect(
      recorder.runAndRecord(TENANT, ACTOR, 'live', [
        { id: 'live', expected: 'DENIED', run },
      ]),
    ).rejects.toBeInstanceOf(DomainException);
    expect(run).not.toHaveBeenCalled();
    expect(
      prisma.provider_sandbox_case_records.createMany,
    ).not.toHaveBeenCalled();
  });
});

describe('provisioning cleanup fail-closed metadata', () => {
  function serviceFor(
    events: Array<{ id: string; tenant_id: string; metadata: unknown }>,
    options: {
      updateAuthError?: unknown;
      deleteAuthError?: unknown;
      resolvedCount?: number;
    } = {},
  ) {
    const tx = {
      students: { deleteMany: jest.fn() },
      staff: { deleteMany: jest.fn() },
      guardians: { deleteMany: jest.fn() },
      public_users: { deleteMany: jest.fn() },
      user_roles: { deleteMany: jest.fn() },
      profiles: { deleteMany: jest.fn() },
      security_audit_events: {
        findFirst: jest.fn().mockResolvedValue({ id: 'held-claim' }),
        updateMany: jest
          .fn()
          .mockResolvedValue({ count: options.resolvedCount ?? 1 }),
      },
    };
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      public_users: { findUnique: jest.fn().mockResolvedValue(null) },
      security_audit_events: {
        findMany: jest.fn().mockResolvedValue(events),
        count: jest.fn().mockResolvedValue(events.length),
        findFirst: jest.fn().mockResolvedValue({ id: 'held-claim' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) =>
        run(tx),
      ),
    };
    const client = {
      auth: {
        admin: {
          updateUserById: jest
            .fn()
            .mockResolvedValue({ error: options.updateAuthError ?? null }),
          deleteUser: jest
            .fn()
            .mockResolvedValue({ error: options.deleteAuthError ?? null }),
        },
      },
    };
    const supabase = { getClient: jest.fn().mockReturnValue(client) };
    return {
      service: new ProvisioningCleanupService(
        prisma as unknown as PrismaService,
        supabase as unknown as SupabaseService,
      ),
      prisma,
      client,
      tx,
    };
  }

  it('counts malformed cleanup metadata as failed instead of guessing', async () => {
    const { service } = serviceFor([
      { id: 'event-1', tenant_id: 'tenant-1', metadata: null },
      {
        id: 'event-2',
        tenant_id: 'tenant-1',
        metadata: { auth_user_id: 'user-1' },
      },
      {
        id: 'event-3',
        tenant_id: 'tenant-1',
        metadata: { auth_user_id: 'user-1', resources: ['unknown-resource'] },
      },
    ]);
    await expect(service.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 3,
      remaining: 3,
    });
  });

  it('treats a primitive auth failure as real and leaves the receipt unresolved', async () => {
    const { service, client, tx } = serviceFor(
      [
        {
          id: 'event-1',
          tenant_id: 'tenant-1',
          metadata: {
            schema_version: 1,
            identity_custody: 'verified',
            auth_user_id: 'user-1',
            resources: [],
            attempt_started_at: new Date(0).toISOString(),
            auth_created_at: new Date(0).toISOString(),
            auth_creation_attempt_id: 'event-1',
            auth_creation_user_id: 'user-1',
            auth_creation_operation: 'admin.createUser',
          },
        },
      ],
      { updateAuthError: 'auth offline' },
    );
    await expect(service.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
    expect(client.auth.admin.updateUserById).toHaveBeenCalledWith('user-1', {
      ban_duration: '876000h',
    });
    expect(client.auth.admin.deleteUser).not.toHaveBeenCalled();
    expect(tx.security_audit_events.updateMany).not.toHaveBeenCalled();
  });

  it('accepts an already-missing auth user but requires one receipt CAS update', async () => {
    const { service, client, tx } = serviceFor(
      [
        {
          id: 'event-1',
          tenant_id: 'tenant-1',
          metadata: {
            schema_version: 1,
            identity_custody: 'verified',
            auth_user_id: 'user-1',
            resources: [],
            attempt_started_at: new Date(0).toISOString(),
            auth_created_at: new Date(0).toISOString(),
            auth_creation_attempt_id: 'event-1',
            auth_creation_user_id: 'user-1',
            auth_creation_operation: 'admin.createUser',
          },
        },
      ],
      {
        deleteAuthError: { status: 404, message: 'User not found' },
        resolvedCount: 0,
      },
    );
    await expect(service.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
    expect(client.auth.admin.deleteUser).toHaveBeenCalledWith('user-1');
    expect(tx.security_audit_events.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'event-1', resolved: false }),
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature 95 D3 anchor (BP-BLUEPRINT-0486-AC-001): versioned schedule policy.
// ---------------------------------------------------------------------------

describe('queue edge contracts', () => {
  it('BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects', () => {
    const v3 = {
      id: 'p3',
      policy_key: 'nightly',
      version: 3,
      timezone: 'Europe/London',
      local_times: ['01:30'],
      weekdays: [],
      gap_rule: 'skip',
      repeated_hour_rule: 'first',
      misfire_rule: 'skip_and_record',
      misfire_grace_seconds: 86_400 * 3,
      overlap_rule: 'allow',
      enabled: true,
      effective_at: new Date('2026-10-01T00:00:00Z'),
      target_queue: 'report',
      target_job_name: 'nightly',
    };
    // Europe/London falls back on 2026-10-25: 01:30 repeats, yet one key, one run.
    const planned = planFires95({
      versions: [v3],
      from: new Date('2026-10-24T00:00:00Z'),
      to: new Date('2026-10-26T12:00:00Z'),
      runInFlight: false,
      maxFires: 20,
    });
    const keys = planned.map((p) => p.fire.local_key);
    expect(keys.filter((k) => k === '2026-10-25T01:30')).toHaveLength(1);
    expect(new Set(keys).size).toBe(keys.length);
    // Disable is a new version: no fire after it runs.
    const v4 = {
      ...v3,
      id: 'p4',
      version: 4,
      enabled: false,
      effective_at: new Date('2026-10-25T12:00:00Z'),
    };
    const after = planFires95({
      versions: [v3, v4],
      from: new Date('2026-10-24T00:00:00Z'),
      to: new Date('2026-10-27T12:00:00Z'),
      runInFlight: false,
      maxFires: 20,
    }).filter((p) => p.fire.nominal_at >= v4.effective_at);
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((p) => p.verdict.action === 'skip')).toBe(true);
  });
});
