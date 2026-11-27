import { Logger } from '@nestjs/common';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { verifyAuditChain } from '../common/graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import * as chainHelper from './audit-chain.helper';
import * as platformHelper from './audit-platform-chain.helper';
import {
  auditCheckpointDue,
  runAuditIntegrityPass,
} from './audit-integrity-pass.helper';
import { AuditIntegrityCronController } from './audit-integrity-cron.controller';

jest.mock('./audit-chain.helper', () => ({
  ...jest.requireActual('./audit-chain.helper'),
  sealPendingAuditFacts: jest.fn(),
  readChainHead: jest.fn(),
  latestAuditCheckpoint: jest.fn(),
  writeAuditCheckpoint: jest.fn(),
}));
jest.mock('./audit-platform-chain.helper', () => ({
  ...jest.requireActual('./audit-platform-chain.helper'),
  sealPendingPlatformAuditFacts: jest.fn(),
  readPlatformChainHead: jest.fn(),
  latestPlatformAuditCheckpoint: jest.fn(),
  writePlatformAuditCheckpoint: jest.fn(),
  verifyPlatformLiveRange: jest.fn(),
}));

/**
 * FR-008: a mutated retained event is detected by the chain, raises a
 * page-level alert at threshold one and is recorded append-only, so a later
 * export cannot hide it. The alert carries no payload.
 */
describe('FR-008 tamper detection raises an alert', () => {
  it('detects the mutation, records the break and pages without payload', async () => {
    const chain = buildTestChain(4);
    const tampered = chain.map((f, i) =>
      i === 2 ? { ...f, resource_id: null } : f,
    );
    const result = verifyAuditChain(tampered, {
      chainScope: TEST_TENANT,
      mode: 'LIVE',
      expectedFirstSequence: 1,
      verifySignature: testVerify,
    });
    expect(result).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 3,
    });

    const create = jest.fn().mockResolvedValue({ id: 'run-1' });
    const service = new AuditIntegrityAlertService({
      audit_verification_runs: { create },
    } as unknown as PrismaService);
    const errors = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    await service.recordRun(
      TEST_TENANT,
      'SCHEDULED',
      { from: 1, through: 4 },
      result,
    );
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      result: 'BROKEN',
      break_class: 'MUTATION',
      break_sequence: BigInt(3),
    });
    expect(data.alerted_at).toBeInstanceOf(Date);
    const line = String(errors.mock.calls[0][0]);
    expect(line).toContain('"alert":"PAGE"');
    expect(line).not.toContain('invoice');
    expect(line).not.toContain('UPDATE');
    errors.mockRestore();
  });

  it('records a clean run without alerting', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'run-2' });
    const service = new AuditIntegrityAlertService({
      audit_verification_runs: { create },
    } as unknown as PrismaService);
    await service.recordRun(
      TEST_TENANT,
      'EXPORT',
      { from: 1, through: 1 },
      {
        status: 'VERIFIED',
        fact_count: 1,
        head_hash: 'h',
      },
    );
    expect(create.mock.calls[0][0].data).toMatchObject({
      result: 'VERIFIED',
      break_class: null,
      alerted_at: null,
    });
  });
});

/**
 * FR-008 detection SLO (LB-33 provisional): the scheduled integrity pass,
 * GET /api/v1/internal/cron/audit-integrity every 15 minutes, seals pending
 * authoritative facts, checkpoints every 1,000 facts or 5 minutes, runs the
 * live verifier on every tenant chain and the platform chain, pages every
 * break through the alert service (sequence and class, no payload), reports
 * checkpoint age, never repairs, and never double-runs under the lease.
 */
describe('FR-008 scheduled integrity pass', () => {
  const chain = chainHelper as jest.Mocked<typeof chainHelper>;
  const platform = platformHelper as jest.Mocked<typeof platformHelper>;
  const NOW = Date.parse('2026-11-12T08:00:00.000Z');
  const cp = (through: number, ageMs: number) => ({
    id: `cp-${through}`,
    chain_scope: TEST_TENANT,
    through_sequence: through,
    head_hash: 'a'.repeat(64),
    created_at: new Date(NOW - ageMs).toISOString(),
    signature: 's',
  });

  function harness(opts: { lease?: boolean; tenants?: string[] } = {}) {
    const queryRaw = jest.fn((s: TemplateStringsArray, ...v: unknown[]) => {
      const sql = s.join('?');
      if (sql.includes('audit_integrity_leases')) {
        return Promise.resolve(opts.lease === false ? [] : [{ holder: v[1] }]);
      }
      return Promise.resolve(
        (opts.tenants ?? [TEST_TENANT]).map((tenant_id) => ({ tenant_id })),
      );
    });
    const create = jest.fn().mockResolvedValue({ id: 'run' });
    const prisma = {
      $queryRaw: queryRaw,
      $executeRaw: jest.fn().mockResolvedValue(1),
      audit_verification_runs: {
        create,
        findFirst: jest.fn().mockResolvedValue(null),
      },
      audit_logs: {
        updateMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
    };
    const alerts = new AuditIntegrityAlertService(
      prisma as unknown as PrismaService,
    );
    const verify = {
      verifyLiveRange: jest
        .fn()
        .mockResolvedValue({
          status: 'VERIFIED',
          fact_count: 3,
          head_hash: 'h',
        }),
    };
    const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const signer = { keyRef: 'k1', sign: jest.fn(), verify: jest.fn() };
    const mirror = { put: jest.fn(), get: jest.fn() };
    const deps = {
      prisma: prisma as unknown as PrismaService,
      signer,
      mirror,
      verify,
      alerts,
      logger,
      now: () => NOW,
      holder: 'holder-1',
    };
    return { deps, prisma, verify, logger, create, queryRaw };
  }

  let errors: jest.SpyInstance;
  beforeEach(() => {
    jest.resetAllMocks();
    errors = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    chain.sealPendingAuditFacts.mockResolvedValue(3);
    chain.readChainHead.mockResolvedValue({
      lastSequence: 1_003,
      lastHash: 'h',
    });
    chain.latestAuditCheckpoint.mockResolvedValue(cp(1, 60_000));
    chain.writeAuditCheckpoint.mockResolvedValue(cp(1_003, 0));
    platform.sealPendingPlatformAuditFacts.mockResolvedValue(0);
    platform.readPlatformChainHead.mockResolvedValue({
      lastSequence: 2,
      lastHash: 'p',
    });
    platform.latestPlatformAuditCheckpoint.mockResolvedValue({
      ...cp(2, 60_000),
      chain_scope: 'platform',
    });
    platform.writePlatformAuditCheckpoint.mockResolvedValue(null);
    platform.verifyPlatformLiveRange.mockResolvedValue({
      result: {
        status: 'BROKEN',
        break_class: 'MUTATION',
        sequence: 2,
        index: null,
      },
      range: { from: 1, through: 2 },
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it('checkpoints on the 1,000-fact or 5-minute cadence', () => {
    expect(auditCheckpointDue(0, null, NOW)).toBe(false);
    expect(auditCheckpointDue(5, null, NOW)).toBe(true);
    expect(auditCheckpointDue(10, cp(10, 3_600_000), NOW)).toBe(false);
    expect(auditCheckpointDue(1_009, cp(9, 1_000), NOW)).toBe(true);
    expect(auditCheckpointDue(11, cp(10, 4 * 60_000), NOW)).toBe(false);
    expect(auditCheckpointDue(11, cp(10, 5 * 60_000), NOW)).toBe(true);
  });

  it('seals, checkpoints, verifies every chain, pages the platform break and never repairs', async () => {
    const h = harness();
    const summary = await runAuditIntegrityPass(h.deps);
    expect(summary).toMatchObject({
      ok: true,
      lease: 'ACQUIRED',
      scopes: 2,
      sealed: 3,
      checkpoints_written: 1,
      verified: 1,
      audit_integrity_break_total: 1,
      errors: 0,
    });
    // Tenant chain: sealed, checkpointed (1,002 facts since the last), verified.
    expect(chain.sealPendingAuditFacts).toHaveBeenCalledWith(
      h.deps.prisma,
      TEST_TENANT,
    );
    expect(chain.writeAuditCheckpoint).toHaveBeenCalledWith(
      h.deps.prisma,
      h.deps.signer,
      h.deps.mirror,
      TEST_TENANT,
    );
    expect(h.verify.verifyLiveRange).toHaveBeenCalledWith(
      TEST_TENANT,
      1,
      1_003,
      'SCHEDULED',
    );
    // Platform chain: verified and its break recorded with tenant_id NULL.
    expect(platform.verifyPlatformLiveRange).toHaveBeenCalledWith(
      h.deps.prisma,
      h.deps.signer,
      h.deps.mirror,
      1,
      2,
    );
    expect(h.create.mock.calls[0][0].data).toMatchObject({
      chain_scope: 'platform',
      tenant_id: null,
      mode: 'SCHEDULED',
      result: 'BROKEN',
      break_class: 'MUTATION',
      break_sequence: BigInt(2),
    });
    const page = String(
      errors.mock.calls.find((c) =>
        String(c[0]).includes('"alert":"PAGE"'),
      )?.[0],
    );
    expect(page).toContain('"chain_scope":"platform"');
    expect(page).not.toMatch(/invoice|changes|secret/);
    // Never repairs: no audit row is written, updated or deleted by the pass.
    for (const fn of Object.values(h.prisma.audit_logs))
      expect(fn).not.toHaveBeenCalled();
    // Lease released; structured metrics carry checkpoint age and break total.
    expect(h.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const lines = h.logger.log.mock.calls.map((c) => JSON.parse(String(c[0])));
    expect(
      lines.find(
        (l) =>
          l.event === 'audit.integrity.scope' && l.chain_scope === TEST_TENANT,
      ),
    ).toMatchObject({
      checkpoint_status: 'WRITTEN',
      audit_checkpoint_age_seconds: 0,
      result: 'VERIFIED',
    });
    expect(lines.find((l) => l.event === 'audit.integrity.pass')).toMatchObject(
      { audit_integrity_break_total: 1 },
    );
  });

  it('does not run when another invocation holds the lease', async () => {
    const h = harness({ lease: false });
    const summary = await runAuditIntegrityPass(h.deps);
    expect(summary).toMatchObject({ lease: 'HELD_ELSEWHERE', scopes: 0 });
    expect(chain.sealPendingAuditFacts).not.toHaveBeenCalled();
    expect(platform.sealPendingPlatformAuditFacts).not.toHaveBeenCalled();
    expect(h.verify.verifyLiveRange).not.toHaveBeenCalled();
    expect(h.prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('pages a stale checkpoint (older than twice the cadence) when custody is unavailable', async () => {
    chain.latestAuditCheckpoint.mockResolvedValue(cp(1, 11 * 60_000));
    chain.writeAuditCheckpoint.mockRejectedValue(
      new Error('Audit checkpoint custody is not configured'),
    );
    const h = harness();
    const summary = await runAuditIntegrityPass(h.deps);
    expect(summary.stale_checkpoints).toBeGreaterThanOrEqual(1);
    expect(summary.max_checkpoint_age_seconds).toBe(660);
    const stale = h.logger.error.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('audit.checkpoint.stale'));
    expect(stale).toContain('"alert":"PAGE"');
    expect(stale).toContain('"metric":"audit_checkpoint_age_seconds"');
  });

  it('keeps visiting the remaining chains when one chain fails', async () => {
    const OTHER = '22222222-2222-4222-8222-222222222222';
    chain.sealPendingAuditFacts.mockImplementation(async (_p, tenantId) => {
      if (tenantId === TEST_TENANT) throw new Error('db timeout');
      return 0;
    });
    const h = harness({ tenants: [TEST_TENANT, OTHER] });
    const summary = await runAuditIntegrityPass(h.deps);
    expect(summary).toMatchObject({ scopes: 3, errors: 1 });
    expect(h.verify.verifyLiveRange).toHaveBeenCalledWith(
      OTHER,
      1,
      1_003,
      'SCHEDULED',
    );
    const failed = h.logger.error.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('scope.failed'));
    expect(failed).not.toContain('db timeout');
  });

  it('wires the internal cron route behind CronSecretGuard', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, AuditIntegrityCronController),
    ).toBe('internal/cron');
    expect(
      Reflect.getMetadata(
        PATH_METADATA,
        AuditIntegrityCronController.prototype.run,
      ),
    ).toBe('audit-integrity');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AuditIntegrityCronController),
    ).toEqual([CronSecretGuard]);
  });
});
