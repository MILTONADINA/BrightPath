import { HttpException } from '@nestjs/common';
import { AuditExportService } from './audit-export.service';
import { AuditAccessGrantService } from './audit-access-grant.service';
import { AuditService } from './audit.service';
import { AuditVerifyService } from './audit-verify.service';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';
import {
  appendChainedAuditFact,
  latestAuditCheckpoint,
  readChainHead,
  readAuditChainPage,
} from './audit-chain.helper';
import { fetchSecurityAuditLogPage } from '../security/security-audit-log-page.helper';
import { AuditSearchService } from './audit-search.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import {
  SECURITY_AUDIT_CAPABILITIES,
  deniedByDefaultSecurityAuditCapabilities,
} from '../common/capabilities/security-audit.capabilities';
import {
  AUDIT_GENESIS_HASH,
  AUDIT_REDACTION_POLICY_VERSION,
  auditManifestIntact,
  buildAuditExportManifest,
  computeAuditEventHash,
  isChainableFactClass,
  redactAuditFactForExport,
  verifyAuditChain,
  type ChainedAuditFact,
} from '../common/graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  factInput,
  testCheckpoint,
  testSign,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';
import type { AuditExportActor } from './audit-export.helper';

jest.mock('./audit-chain.helper', () => {
  const actual = jest.requireActual('./audit-chain.helper');
  return {
    ...actual,
    sealPendingAuditFacts: jest.fn().mockResolvedValue(0),
    writeAuditCheckpoint: jest.fn(),
    latestAuditCheckpoint: jest.fn(),
    readChainHead: jest.fn(),
  };
});
jest.mock('./security-audit.helper', () => {
  const actual = jest.requireActual('./security-audit.helper');
  return { ...actual, captureAuditCohort: jest.fn(actual.captureAuditCohort) };
});

const SCHOOL_ORG = '77777777-7777-4777-8777-777777777777';
const opts = (extra: object = {}) => ({
  chainScope: TEST_TENANT,
  mode: 'ARTIFACT' as const,
  expectedFirstSequence: 1,
  verifySignature: testVerify,
  ...extra,
});
const first = (r: unknown) =>
  r as { status: string; break_class?: string; sequence?: number | null };

describe('BP-AUDIT-EXPORT-001 FR-001 export authorization, scope and receipt', () => {
  const actor: AuditExportActor = {
    tenantId: TEST_TENANT,
    userId: 'admin-1',
    support: false,
    grantId: null,
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL_ORG] },
    correlationId: 'c-1',
  };
  const dto = {
    intent_id: '33333333-3333-4333-8333-333333333333',
    purpose: 'LEGAL_HOLD',
    purpose_reference: 'LH-1',
    recipient: 'counsel',
    destination: 'secure-share',
    organization_id: SCHOOL_ORG,
    window_start: '2026-11-01T00:00:00.000Z',
    window_end: '2026-11-02T00:00:00.000Z',
    irreversible_disclosure_acknowledged: true,
  } as unknown as SecurityAuditCreateExportDto;

  it('BP-AUDIT-EXPORT-001 FR-001: denies by default (role rank grants nothing) and records a DENIED receipt', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'r' });
    const prisma = {
      audit_exceptional_grants: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      audit_disclosure_receipts: { create },
    };
    const err = await resolveSecurityAuditActor(
      prisma as unknown as PrismaService,
      deniedByDefaultSecurityAuditCapabilities,
      {
        user: { sub: 'admin-1', tenant_id: TEST_TENANT },
        userRoles: ['owner', 'admin'],
        headers: {},
      },
      {
        operation: 'EXPORT',
        capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
        route: 'POST /audit-logs/exports',
        purpose: 'LEGAL_HOLD',
      },
    ).catch((e: unknown) => e);
    expect((err as HttpException).getStatus()).toBe(403);
    expect(create.mock.calls[0][0].data).toMatchObject({
      kind: 'DENIED',
      tenant_id: TEST_TENANT,
    });
  });

  it('BP-AUDIT-EXPORT-001 FR-001: binds the snapshot to tenant and leaf school and commits the EXPORT_CREATED receipt in the same transaction', async () => {
    const order: string[] = [];
    const prisma = {
      audit_export_snapshots: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) => {
            order.push('snapshot');
            return Promise.resolve({
              ...data,
              manifest: {},
              expires_at: new Date(),
            });
          }),
      },
      audit_disclosure_receipts: {
        create: jest.fn().mockImplementation(() => {
          order.push('receipt');
          return Promise.resolve({ id: 'r-1' });
        }),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    const { writeAuditCheckpoint } = jest.requireMock('./audit-chain.helper');
    const { captureAuditCohort } = jest.requireMock('./security-audit.helper');
    writeAuditCheckpoint.mockResolvedValue({
      id: 'cp',
      chain_scope: TEST_TENANT,
      through_sequence: 0,
      head_hash: AUDIT_GENESIS_HASH,
      created_at: 'x',
      signature: 's',
    });
    captureAuditCohort.mockResolvedValueOnce({
      firstSequence: null,
      upperSequence: 0,
      declaredTotal: 0,
      manifest: { completeness: 'COMPLETE', digest: 'd' },
    });
    const service = new AuditExportService(
      prisma as unknown as PrismaService,
      { keyRef: 'k', sign: testSign, verify: testVerify },
      { put: jest.fn(), get: jest.fn() },
      {} as AuditIntegrityAlertService,
    );
    await service.createSnapshot(actor, dto);
    expect(
      prisma.audit_export_snapshots.findFirst.mock.calls[0][0].where.tenant_id,
    ).toBe(TEST_TENANT);
    const data = prisma.audit_export_snapshots.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TEST_TENANT,
      organization_id: SCHOOL_ORG,
      scope_kind: 'SCHOOL',
      purpose: 'LEGAL_HOLD',
      requested_by: 'admin-1',
    });
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'EXPORT_CREATED',
      tenant_id: TEST_TENANT,
      organization_id: SCHOOL_ORG,
      actor_id: 'admin-1',
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['snapshot', 'receipt']);
  });
});

describe('BP-AUDIT-EXPORT-001 FR-002 stable cohort', () => {
  it('BP-AUDIT-EXPORT-001 FR-002: excludes facts after the captured upper sequence and labels a partial cohort', async () => {
    const actual = jest.requireActual('./security-audit.helper');
    const { readChainHead: head } = jest.requireMock('./audit-chain.helper');
    head.mockResolvedValue({ lastSequence: 20, lastHash: 'h' });
    const row = (s: number) => ({
      sequence: s,
      prev_hash: 'p'.repeat(64),
      event_hash: `${s}`.padStart(64, 'e'),
    });
    const findFirst = jest
      .fn()
      .mockImplementation(({ where }: { where: { sequence?: number } }) =>
        Promise.resolve(row(where.sequence ?? 1)),
      );
    const prisma = {
      audit_logs: { findFirst, count: jest.fn().mockResolvedValue(3) },
    };
    const cp = {
      id: 'cp',
      chain_scope: TEST_TENANT,
      through_sequence: 10,
      head_hash: 'c'.repeat(64),
      created_at: 'x',
      signature: 's',
    };
    const cohort = await actual.captureAuditCohort(
      prisma as unknown as PrismaService,
      {
        snapshotId: 's',
        tenantId: TEST_TENANT,
        organizationId: null,
        purpose: 'RETENTION',
        windowStart: new Date('2026-11-01'),
        windowEnd: new Date('2026-11-02'),
      },
      cp,
      () => 'sig',
    );
    expect(cohort.upperSequence).toBe(10);
    expect(cohort.manifest.completeness).toBe('PARTIAL');
    for (const c of findFirst.mock.calls)
      expect(c[0].where.tenant_id).toBe(TEST_TENANT);
    expect(prisma.audit_logs.count.mock.calls[0][0].where.tenant_id).toBe(
      TEST_TENANT,
    );
  });
});

describe('BP-AUDIT-EXPORT-001 FR-003 redaction', () => {
  it('BP-AUDIT-EXPORT-001 FR-003: leaks no secret, token, raw IP or user agent and pins the policy version in the manifest', () => {
    const fact = redactAuditFactForExport({
      ...factInput(1),
      user_id: 'u-1',
      school_id: null,
      changes: { password: 'hunter2', refresh_token: 'tok-secret-value' },
      ip_address: '198.51.100.23',
      user_agent: 'Mozilla/5.0 (iPhone)',
      created_at: '2026-11-01T00:00:00.000Z',
      prev_hash: AUDIT_GENESIS_HASH,
      event_hash: '1'.repeat(64),
    } as never);
    const text = JSON.stringify(fact);
    for (const leaked of [
      'hunter2',
      'tok-secret-value',
      '198.51.100.23',
      'Mozilla',
    ])
      expect(text).not.toContain(leaked);
    const m = buildAuditExportManifest(
      {
        snapshot_id: 's',
        chain_scope: TEST_TENANT,
        tenant_id: TEST_TENANT,
        organization_id: null,
        purpose: 'RETENTION',
        window_start: 'a',
        window_end: 'b',
        upper_sequence: 0,
        policy_version: AUDIT_REDACTION_POLICY_VERSION,
        first_sequence: null,
        last_sequence: null,
        first_prev_hash: null,
        head_hash: null,
        fact_count: 0,
        declared_total: 0,
        checkpoint: null,
        created_at: 'c',
      },
      testSign,
    );
    expect(m.policy_version).toBe(AUDIT_REDACTION_POLICY_VERSION);
    // The version is covered by the signature: changing it breaks the manifest.
    expect(
      auditManifestIntact({ ...m, policy_version: 'older' }, testVerify),
    ).toBe(false);
  });
});

describe('BP-AUDIT-EXPORT-001 FR-004 tamper matrix', () => {
  const chain = buildTestChain(5);
  const cp = testCheckpoint(chain);
  const run = (entries: ChainedAuditFact[]) =>
    first(
      verifyAuditChain(
        entries,
        opts({
          checkpoint: cp,
          expectedLastSequence: 5,
          expectedCount: 5,
          expectedHeadHash: chain[4].event_hash,
        }),
      ),
    );

  it('BP-AUDIT-EXPORT-001 FR-004: verifies the intact artifact', () => {
    expect(run(chain).status).toBe('VERIFIED');
  });

  it('BP-AUDIT-EXPORT-001 FR-004: detects mutation, deletion, reorder, truncation and insertion', () => {
    const mutated = chain.map((f, i) =>
      i === 2 ? { ...f, action: 'DELETE' } : f,
    );
    expect(run(mutated)).toMatchObject({ status: 'BROKEN', sequence: 3 });
    const deleted = chain.filter((_, i) => i !== 2);
    expect(run(deleted).status).toBe('BROKEN');
    const reordered = [chain[0], chain[2], chain[1], chain[3], chain[4]];
    expect(run(reordered).status).toBe('BROKEN');
    const truncated = chain.slice(0, 4);
    expect(run(truncated).status).toBe('BROKEN');
    const foreign = buildTestChain(5, '22222222-2222-4222-8222-222222222222');
    const inserted = [
      chain[0],
      { ...foreign[1], prev_hash: chain[0].event_hash },
      ...chain.slice(2),
    ];
    expect(run(inserted)).toMatchObject({
      status: 'BROKEN',
      break_class: 'INSERTION',
    });
    const classes = new Set(
      [mutated, deleted, reordered, truncated, inserted].map(
        (e) => run(e).break_class,
      ),
    );
    expect(classes.size).toBeGreaterThanOrEqual(3);
  });
});

describe('BP-AUDIT-EXPORT-001 FR-006 verification alone and after restore', () => {
  const chain = buildTestChain(5);
  const cp = testCheckpoint(chain);

  it('BP-AUDIT-EXPORT-001 FR-006: verifies from the artifact plus the independent checkpoint, reports the first break and does not repair', () => {
    const frozen = chain.map((f) =>
      Object.freeze({ ...f }),
    ) as ChainedAuditFact[];
    const bad = frozen.map((f, i) =>
      i >= 1 ? { ...f, resource_type: 'x' } : f,
    );
    const before = JSON.stringify(bad);
    const r = first(
      verifyAuditChain(bad, opts({ checkpoint: cp, expectedLastSequence: 5 })),
    );
    expect(r).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 2,
    });
    expect(JSON.stringify(bad)).toBe(before);
    expect(
      first(
        verifyAuditChain(
          chain,
          opts({ checkpoint: { ...cp, signature: 'forged' } }),
        ),
      ),
    ).toMatchObject({ status: 'BROKEN', break_class: 'CHECKPOINT_INVALID' });
  });

  it('BP-AUDIT-EXPORT-001 FR-006: flags a restored store behind the independent checkpoint as ROLLBACK without writing', async () => {
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(cp);
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: 3,
      lastHash: 'h',
    });
    const prisma = {
      audit_logs: {
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
        create: jest.fn(),
      },
    };
    const alerts = {
      recordRun: jest.fn().mockResolvedValue({}),
      recordBreak: jest.fn(),
    };
    const service = new AuditVerifyService(
      prisma as unknown as PrismaService,
      { keyRef: 'k', sign: testSign, verify: testVerify },
      { put: jest.fn(), get: jest.fn().mockResolvedValue(JSON.stringify(cp)) },
      alerts as unknown as AuditIntegrityAlertService,
    );
    const r = await service.verifyLiveRange(TEST_TENANT, 1, 100);
    expect(r).toMatchObject({ status: 'BROKEN', break_class: 'ROLLBACK' });
    expect(prisma.audit_logs.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.deleteMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('BP-AUDIT-EXPORT-001 FR-007 append-only bound facts', () => {
  it('BP-AUDIT-EXPORT-001 FR-007: binds every field into the hash and appends a correction as a new linked fact', async () => {
    const base = computeAuditEventHash(AUDIT_GENESIS_HASH, factInput(1));
    const fields = [
      'id',
      'chain_scope',
      'sequence',
      'tenant_id',
      'school_id',
      'user_id',
      'action',
      'resource_type',
      'resource_id',
      'status',
      'catalogue_operation_id',
      'intent_id',
      'outcome_version',
      'correction_of',
      'created_at',
    ] as const;
    for (const f of fields) {
      const v = f === 'sequence' || f === 'outcome_version' ? 99 : 'changed';
      expect(
        computeAuditEventHash(AUDIT_GENESIS_HASH, { ...factInput(1), [f]: v }),
      ).not.toBe(base);
    }
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { last_sequence: BigInt(4), last_hash: 'a'.repeat(64) },
        ]),
      audit_logs: {
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ ...data, id: 'fact-5', created_at: new Date() }),
          ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_chain_heads: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const out = await appendChainedAuditFact(tx as never, {
      tenant_id: TEST_TENANT,
      school_id: null,
      user_id: 'u-1',
      action: 'UPDATE',
      resource_type: 'invoice',
      resource_id: null,
      status: 'success',
      fact_class: 'AUTHORITATIVE',
      catalogue_operation_id: 'BP-X-001',
      intent_id: null,
      outcome_version: 2,
      correction_of: 'fact-1',
      changes: {},
      ip_address: null,
      user_agent: null,
    });
    expect(out.sequence).toBe(5);
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      correction_of: 'fact-1',
      outcome_version: 2,
    });
    expect(tx.audit_logs.updateMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TEST_TENANT,
      sequence: null,
    });
    expect(tx.audit_logs).not.toHaveProperty('delete');
    expect(tx.audit_logs).not.toHaveProperty('update');
  });
});

describe('BP-AUDIT-EXPORT-001 FR-010 auditor of the auditor', () => {
  const GRANTEE = '22222222-2222-4222-8222-222222222222';
  function prismaMock(grant: Record<string, unknown> | null = null) {
    const p = {
      audit_exceptional_grants: {
        findFirst: jest.fn().mockResolvedValue(grant),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({
              id: 'g-1',
              approved_at: null,
              revoked_at: null,
              ...data,
            }),
          ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_disclosure_receipts: {
        create: jest.fn().mockResolvedValue({ id: 'r' }),
      },
      $transaction: jest.fn(),
    };
    p.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(p));
    return p;
  }
  const req = {
    intent_id: '33333333-3333-4333-8333-333333333333',
    tenant_id: TEST_TENANT,
    grantee_id: GRANTEE,
    purpose: 'INCIDENT_INVESTIGATION' as const,
    purpose_reference: 'INC-1',
    duration_minutes: 60,
  };

  it('BP-AUDIT-EXPORT-001 FR-010: issues purpose-bound, time-limited grants with their own receipt and refuses self-approval', async () => {
    const prisma = prismaMock();
    await new AuditAccessGrantService(
      prisma as unknown as PrismaService,
    ).request({ userId: 'ops-1', correlationId: null }, req);
    const d = prisma.audit_exceptional_grants.create.mock.calls[0][0].data;
    expect(d.expires_at.getTime() - d.requested_at.getTime()).toBe(60 * 60_000);
    expect(d.purpose).toBe('INCIDENT_INVESTIGATION');
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data.kind,
    ).toBe('GRANT_REQUESTED');
    const pending = {
      id: 'g-1',
      tenant_id: TEST_TENANT,
      grantee_id: GRANTEE,
      requester_id: 'ops-1',
      purpose: 'INCIDENT_INVESTIGATION',
      requested_at: new Date(),
      approved_at: null,
      expires_at: new Date(Date.now() + 60_000),
      revoked_at: null,
    };
    for (const approver of ['ops-1', GRANTEE]) {
      const err = await new AuditAccessGrantService(
        prismaMock(pending) as unknown as PrismaService,
      )
        .approve({ userId: approver, correlationId: null }, 'g-1', {
          tenant_id: TEST_TENANT,
        })
        .catch((e: unknown) => e);
      expect((err as HttpException).getResponse()).toMatchObject({
        code: 'AUDIT.GRANT.INVALID',
      });
    }
  });
});

describe('BP-AUDIT-EXPORT-001 FR-011 client telemetry class', () => {
  it('BP-AUDIT-EXPORT-001 FR-011: stores POST /audit-logs telemetry unchained, and labels security events CLIENT_ASSERTED', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'a1' });
    await new AuditService({
      audit_logs: { create },
    } as unknown as PrismaService).record({
      tenantId: 't-1',
      userId: 'u',
      action: 'x',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      fact_class: 'CLIENT_TELEMETRY',
    });
    expect(create.mock.calls[0][0].data).not.toHaveProperty('sequence');
    expect(create.mock.calls[0][0].data).not.toHaveProperty('event_hash');
    expect(isChainableFactClass('CLIENT_TELEMETRY')).toBe(false);
    const row = {
      id: 'e',
      tenant_id: 't-1',
      event_type: 'a',
      description: 'd',
      severity: 'low',
      created_at: new Date(),
      user_id: null,
      ip_address: null,
      user_agent: null,
      metadata: null,
      resolved: null,
      resolved_at: null,
      resolved_by: null,
      assertion_class: null,
    };
    const prisma = {
      security_audit_events: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([row]),
      },
    };
    const page = await fetchSecurityAuditLogPage(
      prisma as unknown as PrismaService,
      't-1',
      {},
    );
    expect(page.data[0]).toMatchObject({ assertion_class: 'CLIENT_ASSERTED' });
  });
});

describe('BP-AUDIT-EXPORT-001 FR-012 bounded tenant and school predicated reads', () => {
  it('BP-AUDIT-EXPORT-001 FR-012: caps interactive limit at 100, predicates tenant and school, and pages exports by keyset', async () => {
    const tooBig = plainToInstance(AuditSearchQueryDto, { limit: '101' });
    expect((await validate(tooBig)).length).toBeGreaterThan(0);
    const findMany = jest.fn().mockResolvedValue([]);
    const queryRaw = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const school = '88888888-8888-4888-8888-888888888888';
    const prisma = {
      schools: { findMany: jest.fn().mockResolvedValue([{ id: school }]) },
      audit_logs: { findMany, count },
      $queryRaw: queryRaw,
    };
    await new AuditSearchService(prisma as unknown as PrismaService).search(
      { tenantId: TEST_TENANT, operator: false, organizationIds: [SCHOOL_ORG] },
      plainToInstance(AuditSearchQueryDto, { limit: '100' }),
    );
    expect(prisma.schools.findMany.mock.calls[0][0].where.tenant_id).toBe(
      TEST_TENANT,
    );
    // The keyset SQL reads limit + 1 rows (lookahead) and carries the tenant.
    const raw = queryRaw.mock.calls[0][0];
    expect(raw.values.at(-1)).toBeLessThanOrEqual(101);
    expect(raw.values).toContain(TEST_TENANT);
    const w = count.mock.calls[0][0];
    expect(w.where.tenant_id).toBe(TEST_TENANT);
    expect(w.where.school_id).toBeDefined();
    const page = jest.fn().mockResolvedValue([]);
    await readAuditChainPage(
      { audit_logs: { findMany: page } } as unknown as PrismaService,
      TEST_TENANT,
      1,
      10,
      500,
    );
    expect(page.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: TEST_TENANT, chain_scope: TEST_TENANT },
      take: 500,
    });
  });
});
