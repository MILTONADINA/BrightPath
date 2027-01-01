import 'reflect-metadata';
import { HttpException, Logger } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AuditExportService } from './audit-export.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import {
  AuditDisclosureGuard,
  AUDIT_DISCLOSURE_ROUTE_KEY,
} from './audit-disclosure.guard';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';
import type { AuditExportActor } from './audit-export.helper';
import {
  SECURITY_AUDIT_CAPABILITIES,
  deniedByDefaultSecurityAuditCapabilities,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import {
  AUDIT_EXPORT_LIMITS,
  buildAuditExportManifest,
} from '../common/graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  testCheckpoint,
  testSign,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';
import { SettingsAdminController } from '../settings/settings-admin.controller';
import { SecurityEventsController } from '../security/security-events.controller';
import { PlatformAdminController } from '../platform/platform-admin.controller';
import { PlatformInsightsController } from '../platform/platform-insights.controller';
import { PlatformRevenueController } from '../platform/platform-revenue.controller';
import type { PrismaService } from '../prisma/prisma.service';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';

jest.mock('./audit-chain.helper', () => ({
  ...jest.requireActual('./audit-chain.helper'),
  sealPendingAuditFacts: jest.fn().mockResolvedValue(0),
  writeAuditCheckpoint: jest.fn(),
}));
jest.mock('./security-audit.helper', () => {
  const actual = jest.requireActual('./security-audit.helper');
  return { ...actual, captureAuditCohort: jest.fn(actual.captureAuditCohort) };
});

const SCHOOL_ORG = '77777777-7777-4777-8777-777777777777';
const OTHER_ORG = '88888888-8888-4888-8888-888888888888';
const grantingEverything: SecurityAuditCapabilitySource = { holds: () => true };
const signer = { keyRef: 'k', sign: testSign, verify: testVerify };
const mirror = { put: jest.fn(), get: jest.fn() };
const bodyOf = (e: unknown) =>
  JSON.stringify((e as HttpException).getResponse());
const codeOf = (e: unknown) =>
  ((e as HttpException).getResponse() as { code: string }).code;

function actorOf(over: Partial<AuditExportActor> = {}): AuditExportActor {
  return {
    tenantId: TEST_TENANT,
    userId: 'admin-1',
    support: false,
    grantId: null,
    organizationScope: { tenantWide: true, organizationIds: [] },
    correlationId: 'c-1',
    ...over,
  };
}

/** A retained tenant chain as audit_logs rows, optionally with one mutated fact. */
function chainRows(mutateSequence?: number) {
  return buildTestChain(5).map((f) => ({
    ...f,
    created_at: new Date(f.created_at),
    sequence: BigInt(f.sequence),
    changes: { amount: String(f.sequence) },
    ip_address: null,
    user_agent: null,
    ...(f.sequence === mutateSequence ? { action: 'DELETE' } : {}),
  }));
}

function snapshotRow(over: Record<string, unknown> = {}) {
  const chain = buildTestChain(5);
  const manifest = buildAuditExportManifest(
    {
      snapshot_id: 'snap-1',
      chain_scope: TEST_TENANT,
      tenant_id: TEST_TENANT,
      organization_id: null,
      purpose: 'LEGAL_HOLD',
      window_start: '2026-10-31T00:00:00.000Z',
      window_end: '2026-11-03T00:00:00.000Z',
      upper_sequence: 5,
      policy_version: 'p1',
      first_sequence: 1,
      last_sequence: 5,
      first_prev_hash: chain[0].prev_hash,
      head_hash: chain[4].event_hash,
      fact_count: 5,
      declared_total: 5,
      checkpoint: {
        id: 'cp-1',
        through_sequence: 5,
        head_hash: chain[4].event_hash,
      },
      created_at: '2026-11-03T00:00:00.000Z',
    },
    testSign,
  );
  return {
    id: 'snap-1',
    tenant_id: TEST_TENANT,
    organization_id: null,
    requested_by: 'admin-1',
    purpose: 'LEGAL_HOLD',
    window_start: new Date('2026-10-31T00:00:00Z'),
    window_end: new Date('2026-11-03T00:00:00Z'),
    manifest,
    manifest_digest: manifest.digest,
    expires_at: new Date(Date.now() + 60_000),
    ...over,
  };
}

function exportPrisma(
  rows: unknown[],
  snap: Record<string, unknown> = snapshotRow(),
) {
  const cp = testCheckpoint(buildTestChain(5));
  return {
    audit_export_snapshots: { findFirst: jest.fn().mockResolvedValue(snap) },
    audit_disclosure_receipts: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'r-1' }),
    },
    audit_chain_checkpoints: {
      findFirst: jest.fn().mockResolvedValue({
        ...cp,
        through_sequence: BigInt(cp.through_sequence),
        created_at: new Date(cp.created_at),
      }),
    },
    audit_verification_runs: {
      create: jest.fn().mockResolvedValue({ id: 'run-1' }),
    },
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'sch-1' }) },
    audit_logs: {
      findMany: jest.fn().mockResolvedValue(rows),
      count: jest.fn(),
    },
    // The download place is taken in one transaction over these same tables.
    $executeRaw: jest.fn(),
    $transaction: jest.fn(function (
      this: unknown,
      work: (tx: unknown) => unknown,
    ) {
      return work(this);
    }),
  };
}

function exportService(prisma: ReturnType<typeof exportPrisma>) {
  const p = prisma as unknown as PrismaService;
  return new AuditExportService(
    p,
    signer,
    mirror,
    new AuditIntegrityAlertService(p),
  );
}

// The portal half of FR-005 (the accessible irreversible-disclosure warning
// before export creation and before download) is proven by
// apps/portal/src/pages/security/audit-evidence/AuditExportWizard.test.tsx and
// AuditExportResult.test.tsx; this block proves the backend half.
describe('BP-AUDIT-EXPORT-001 BP-EXPORT-001 FR-005 export lifecycle: confirmation, expiry, revalidation, receipt before bytes', () => {
  const dto = {
    intent_id: '33333333-3333-4333-8333-333333333333',
    purpose: 'LEGAL_HOLD',
    purpose_reference: 'LH-1',
    recipient: 'counsel',
    destination: 'secure-share',
    window_start: '2026-11-01T00:00:00.000Z',
    window_end: '2026-11-02T00:00:00.000Z',
    irreversible_disclosure_acknowledged: true,
  } as unknown as SecurityAuditCreateExportDto;

  it('BP-AUDIT-EXPORT-001 BP-EXPORT-001 FR-005: requires the irreversible acknowledgement, persists recipient, destination and expiry with the receipt, and gates download on current requester, scope, expiry and artifact identity', async () => {
    // 1. creation: no acknowledgement -> nothing is written at all.
    const writes = {
      audit_export_snapshots: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      audit_disclosure_receipts: { create: jest.fn() },
      $transaction: jest.fn(),
    };
    const refuser = new AuditExportService(
      writes as unknown as PrismaService,
      signer,
      mirror,
      {} as AuditIntegrityAlertService,
    );
    await expect(
      refuser.createSnapshot(actorOf(), {
        ...dto,
        irreversible_disclosure_acknowledged: false,
      } as never),
    ).rejects.toBeInstanceOf(HttpException);
    expect(writes.$transaction).not.toHaveBeenCalled();
    expect(writes.audit_export_snapshots.create).not.toHaveBeenCalled();

    // 2. creation with acknowledgement: recipient/destination/ack/expiry and receipt in one transaction.
    const order: string[] = [];
    const created = {
      // The per-intent lock.
      $executeRaw: jest.fn(),
      audit_export_snapshots: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) => {
            order.push('snapshot');
            return Promise.resolve({
              ...data,
              manifest: {},
              expires_at: data.expires_at,
            });
          }),
      },
      audit_disclosure_receipts: {
        create: jest.fn().mockImplementation(() => {
          order.push('receipt');
          return Promise.resolve({ id: 'r' });
        }),
      },
      $transaction: jest.fn(),
    };
    created.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(created),
    );
    const { writeAuditCheckpoint } = jest.requireMock('./audit-chain.helper');
    const { captureAuditCohort } = jest.requireMock('./security-audit.helper');
    writeAuditCheckpoint.mockResolvedValue(testCheckpoint(buildTestChain(1)));
    captureAuditCohort.mockResolvedValueOnce({
      firstSequence: null,
      upperSequence: 0,
      declaredTotal: 0,
      manifest: { completeness: 'COMPLETE', digest: 'd' },
    });
    const creator = new AuditExportService(
      created as unknown as PrismaService,
      signer,
      mirror,
      {} as AuditIntegrityAlertService,
    );
    const before = Date.now();
    await creator.createSnapshot(actorOf(), dto);
    const data = created.audit_export_snapshots.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      recipient: 'counsel',
      destination: 'secure-share',
      purpose: 'LEGAL_HOLD',
    });
    expect(data.irreversible_ack_at).toBeInstanceOf(Date);
    const ttl =
      (data.expires_at as Date).getTime() - (data.created_at as Date).getTime();
    expect(ttl).toBe(AUDIT_EXPORT_LIMITS.snapshotTtlMs);
    expect((data.created_at as Date).getTime()).toBeGreaterThanOrEqual(before);
    expect(created.$transaction).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['snapshot', 'receipt']);

    // 3. retrieval: expired, other requester, uncovered school, tampered artifact identity -> no receipt, no read.
    const cases: Array<
      [string, Record<string, unknown>, Partial<AuditExportActor>, string]
    > = [
      [
        'expired',
        { expires_at: new Date(Date.now() - 1) },
        {},
        'AUDIT.SNAPSHOT.EXPIRED',
      ],
      [
        'requester',
        { requested_by: 'someone-else' },
        {},
        'AUDIT.EXPORT.NOT_FOUND',
      ],
      [
        'scope',
        { organization_id: SCHOOL_ORG },
        {
          organizationScope: {
            tenantWide: false,
            organizationIds: [OTHER_ORG],
          },
        },
        'AUDIT.EXPORT.NOT_FOUND',
      ],
      [
        'identity',
        { manifest_digest: 'e'.repeat(64) },
        {},
        'AUDIT.EXPORT.NOT_FOUND',
      ],
    ];
    for (const [label, snapOver, actorOver, code] of cases) {
      const prisma = exportPrisma(chainRows(), snapshotRow(snapOver));
      const err = await exportService(prisma)
        .openDownload(actorOf(actorOver), 'snap-1')
        .catch((e: unknown) => e);
      expect([label, codeOf(err)]).toEqual([label, code]);
      expect(prisma.audit_disclosure_receipts.create).not.toHaveBeenCalled();
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    }

    // 4. a valid retrieval commits the DOWNLOAD receipt (purpose, snapshot, hashed capability) before any byte is read.
    const ok = exportPrisma(chainRows());
    const artifact = await exportService(ok).openDownload(actorOf(), 'snap-1');
    const receipt = ok.audit_disclosure_receipts.create.mock.calls[0][0].data;
    expect(receipt).toMatchObject({
      kind: 'DOWNLOAD',
      purpose: 'LEGAL_HOLD',
      snapshot_id: 'snap-1',
      tenant_id: TEST_TENANT,
    });
    expect(receipt.capability_hash).toMatch(/^[0-9a-f]{64}$/);
    const verifyReads = ok.audit_logs.findMany.mock.calls.length;
    const receiptOrder =
      ok.audit_disclosure_receipts.create.mock.invocationCallOrder[0];
    expect(
      Math.max(...ok.audit_logs.findMany.mock.invocationCallOrder),
    ).toBeLessThan(receiptOrder);
    const lines: string[] = [];
    for await (const line of artifact.body) lines.push(line);
    expect(ok.audit_logs.findMany.mock.calls.length).toBeGreaterThan(
      verifyReads,
    );
    expect(lines.length).toBe(7);
    expect(JSON.parse(lines[0]).type).toBe('manifest');
  });
});

describe('BP-BLUEPRINT-0432-R02-AC-001 FR-008 mutated retained event is detected, alerted and not hidden by export', () => {
  it('BP-BLUEPRINT-0432-R02-AC-001 FR-008: an export over one mutated fact fails at that sequence, records a paged run, releases no receipt and fails again on retry', async () => {
    const logs: string[] = [];
    const spy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation((m: unknown) => void logs.push(String(m)));
    const intact = exportPrisma(chainRows());
    await exportService(intact).openDownload(actorOf(), 'snap-1');
    expect(intact.audit_verification_runs.create).not.toHaveBeenCalled();
    expect(logs).toHaveLength(0);

    const prisma = exportPrisma(chainRows(3));
    const service = exportService(prisma);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const err = await service
        .openDownload(actorOf(), 'snap-1')
        .catch((e: unknown) => e);
      expect((err as HttpException).getStatus()).toBe(409);
      expect((err as HttpException).getResponse()).toMatchObject({
        code: 'AUDIT.INTEGRITY.BREAK',
        details: { sequence: 3, class: 'MUTATION' },
      });
      expect(bodyOf(err)).not.toMatch(/DELETE|invoice|UPDATE/);
    }
    expect(prisma.audit_disclosure_receipts.create).not.toHaveBeenCalled();
    expect(prisma.audit_verification_runs.create).toHaveBeenCalledTimes(2);
    const run = prisma.audit_verification_runs.create.mock.calls[0][0].data;
    expect(run).toMatchObject({
      tenant_id: TEST_TENANT,
      mode: 'EXPORT',
      result: 'BROKEN',
      break_class: 'MUTATION',
      break_sequence: BigInt(3),
    });
    expect(run.alerted_at).toBeInstanceOf(Date);
    expect(logs).toHaveLength(2);
    const line = JSON.parse(logs[0]);
    expect(line).toMatchObject({
      alert: 'PAGE',
      break_sequence: 3,
      break_class: 'MUTATION',
    });
    expect(logs[0]).not.toMatch(/DELETE|invoice|UPDATE/);
    spy.mockRestore();
  });
});

describe('BP-BLUEPRINT-0432-R02-AC-001 FR-009 support without the grant is denied read and export opaquely', () => {
  const supportReq = {
    user: {
      sub: 'ops-1',
      tenant_id: TEST_TENANT,
      impersonationSessionId: 'imp-1',
    },
    userRoles: ['admin'],
    headers: {},
  };

  it('BP-BLUEPRINT-0432-R02-AC-001 FR-009: denies read and export over a tampered tenant with one identical body, no count, id or payload, in the response or the logs', async () => {
    const prisma = exportPrisma(chainRows(3));
    prisma.audit_exceptional_grants = {
      findFirst: jest.fn().mockResolvedValue(null),
    } as never;
    const logged: string[] = [];
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(
      (level) =>
        jest
          .spyOn(Logger.prototype, level)
          .mockImplementation((m: unknown) => void logged.push(String(m))),
    );
    const guard = new AuditDisclosureGuard(
      {
        getAllAndOverride: () => ({
          route: 'GET /settings/audit-logs',
          scope: 'tenant',
        }),
      } as unknown as Reflector,
      prisma as unknown as PrismaService,
      grantingEverything,
    );
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => supportReq }),
    } as never;
    const readErr = await guard.canActivate(ctx).catch((e: unknown) => e);
    const exportErr = await resolveSecurityAuditActor(
      prisma as unknown as PrismaService,
      grantingEverything,
      supportReq,
      {
        operation: 'EXPORT',
        capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
        requestedTenantId: TEST_TENANT,
        route: 'POST /audit-logs/exports',
      },
    ).catch((e: unknown) => e);
    spies.forEach((s) => s.mockRestore());
    for (const err of [readErr, exportErr]) {
      expect((err as HttpException).getStatus()).toBe(403);
      expect(codeOf(err)).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
      expect((err as HttpException).getResponse()).toMatchObject({
        details: null,
      });
      expect(bodyOf(err)).toBe(bodyOf(readErr));
      expect(bodyOf(err)).not.toMatch(
        /\d{2,}|ops-1|imp-1|invoice|DELETE|audit_logs|count|total/i,
      );
    }
    expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.count).not.toHaveBeenCalled();
    expect(prisma.audit_export_snapshots.findFirst).not.toHaveBeenCalled();
    expect(prisma.audit_verification_runs.create).not.toHaveBeenCalled();
    expect(logged.join('\n')).not.toMatch(/invoice|DELETE|chain|payload/i);
  });
});

describe('BP-BLUEPRINT-0432-R02-AC-001 FR-013 every existing audit-read route denies unauthorised support', () => {
  const routes: Array<[string, object, string]> = [
    [
      'GET /settings/audit-logs',
      SettingsAdminController.prototype,
      'findAuditLogs',
    ],
    [
      'GET /security/audit-logs',
      SecurityEventsController.prototype,
      'getAuditLogs',
    ],
    [
      'GET /platform/audit-logs',
      PlatformAdminController.prototype,
      'getAuditLogs',
    ],
    [
      'GET /platform/audit-logs/security',
      PlatformAdminController.prototype,
      'getSecurityAuditLogs',
    ],
    [
      'GET /platform/audit-logs/search',
      PlatformInsightsController.prototype,
      'searchAuditLogs',
    ],
    [
      'GET /platform/audit-logs/actions',
      PlatformRevenueController.prototype,
      'getAuditActions',
    ],
    [
      'GET /platform/audit-logs/entity-types',
      PlatformRevenueController.prototype,
      'getAuditEntityTypes',
    ],
  ];

  it('BP-BLUEPRINT-0432-R02-AC-001 FR-013: the real route metadata makes the guard deny a support principal and a platform operator without a grant, identically and before any read', async () => {
    const bodies = new Set<string>();
    for (const [route, proto, method] of routes) {
      const handler = (proto as Record<string, unknown>)[method] as object;
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
        AuditDisclosureGuard,
      );
      const options = Reflect.getMetadata(
        AUDIT_DISCLOSURE_ROUTE_KEY,
        handler,
      ) as { route: string; scope: string };
      expect(options.route).toBe(route);
      const requests =
        options.scope === 'tenant'
          ? [
              {
                user: {
                  sub: 'ops-1',
                  tenant_id: TEST_TENANT,
                  impersonationSessionId: 'imp-1',
                },
                userRoles: ['admin'],
                headers: {},
              },
            ]
          : [
              {
                user: { sub: 'ops-2' },
                userRoles: ['platform_admin'],
                headers: {},
              },
              {
                user: { sub: 'ops-1', impersonationSessionId: 'imp-1' },
                userRoles: ['platform_admin'],
                headers: {},
              },
            ];
      for (const req of requests) {
        const prisma = {
          audit_exceptional_grants: {
            findFirst: jest.fn().mockResolvedValue(null),
          },
          audit_disclosure_receipts: {
            create: jest.fn().mockResolvedValue({ id: 'r' }),
          },
          audit_logs: { findMany: jest.fn(), count: jest.fn() },
          security_audit_events: { findMany: jest.fn(), count: jest.fn() },
        };
        const guard = new AuditDisclosureGuard(
          new Reflector(),
          prisma as unknown as PrismaService,
          options.scope === 'tenant'
            ? grantingEverything
            : deniedByDefaultSecurityAuditCapabilities,
        );
        const ctx = {
          getHandler: () => handler,
          getClass: () => (proto as { constructor: unknown }).constructor,
          switchToHttp: () => ({ getRequest: () => req }),
        } as never;
        const err = await guard.canActivate(ctx).catch((e: unknown) => e);
        expect([route, (err as HttpException).getStatus?.()]).toEqual([
          route,
          403,
        ]);
        expect(codeOf(err)).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
        bodies.add(bodyOf(err));
        expect(bodyOf(err)).not.toMatch(
          /\d{2,}|ops-|imp-|count|total|audit_logs/i,
        );
        expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
        expect(prisma.audit_logs.count).not.toHaveBeenCalled();
        expect(prisma.security_audit_events.findMany).not.toHaveBeenCalled();
      }
    }
    expect(bodies.size).toBe(1);
  });
});
