import 'reflect-metadata';
import { HttpException } from '@nestjs/common';
import { AuditExportService } from './audit-export.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import type { AuditExportActor } from './audit-export.helper';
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

jest.mock('./audit-chain.helper', () => ({
  ...jest.requireActual('./audit-chain.helper'),
  sealPendingAuditFacts: jest.fn().mockResolvedValue(0),
  writeAuditCheckpoint: jest.fn(),
}));
jest.mock('./security-audit.helper', () => {
  const actual = jest.requireActual('./security-audit.helper');
  return { ...actual, captureAuditCohort: jest.fn(actual.captureAuditCohort) };
});

/**
 * Feature 78 (security audit) FR-005 (BP-AUDIT-EXPORT-001, BP-EXPORT-001) on
 * the real AuditExportService with only Prisma, the signer and the mirror
 * doubled. This is the backend half of the row. The accessible
 * irreversible-disclosure warning is proven by the portal tests
 * apps/portal/src/pages/security/audit-evidence/AuditExportWizard.test.tsx and
 * AuditExportResult.test.tsx; download purpose revalidation is proven in
 * security-audit-fr-005.row-proof.spec.ts.
 */
const SCHOOL_ORG = '77777777-7777-4777-8777-777777777777';
const OTHER_ORG = '88888888-8888-4888-8888-888888888888';
const signer = { keyRef: 'k', sign: testSign, verify: testVerify };
const mirror = { put: jest.fn(), get: jest.fn() };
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

function chainRows() {
  return buildTestChain(5).map((f) => ({
    ...f,
    created_at: new Date(f.created_at),
    sequence: BigInt(f.sequence),
    changes: { amount: String(f.sequence) },
    ip_address: null,
    user_agent: null,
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

function downloadPrisma(snap: Record<string, unknown>, active = 0) {
  const cp = testCheckpoint(buildTestChain(5));
  return {
    audit_export_snapshots: { findFirst: jest.fn().mockResolvedValue(snap) },
    audit_disclosure_receipts: {
      count: jest.fn().mockResolvedValue(active),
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
      findMany: jest.fn().mockResolvedValue(chainRows()),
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

function service(prisma: object, alerts?: AuditIntegrityAlertService) {
  return new AuditExportService(
    prisma as never,
    signer,
    mirror,
    alerts ?? new AuditIntegrityAlertService(prisma as never),
  );
}

const dto = {
  intent_id: '33333333-3333-4333-8333-333333333333',
  purpose: 'LEGAL_HOLD' as const,
  purpose_reference: 'LH-1',
  recipient: 'counsel',
  destination: 'secure-share',
  window_start: '2026-11-01T00:00:00.000Z',
  window_end: '2026-11-02T00:00:00.000Z',
  irreversible_disclosure_acknowledged: true,
};

describe('feature 78 FR-005 audit export lifecycle (backend half, see the test title)', () => {
  it('feature 78 BP-AUDIT-EXPORT-001 BP-EXPORT-001 FR-005 (backend half; the accessible irreversible-disclosure warning is proven by the portal AuditExportWizard.test.tsx and AuditExportResult.test.tsx, purpose revalidation by security-audit-fr-005.row-proof.spec.ts): acknowledgement, recipient, destination, expiry and limits are enforced, retrieval revalidates requester, scope, expiry and artifact identity, and the receipt precedes every byte', async () => {
    // No acknowledgement: refused before anything is written.
    const refused = {
      audit_export_snapshots: { findFirst: jest.fn(), create: jest.fn() },
      $transaction: jest.fn(),
    };
    await expect(
      service(refused, {} as AuditIntegrityAlertService).createSnapshot(
        actorOf(),
        { ...dto, irreversible_disclosure_acknowledged: false } as never,
      ),
    ).rejects.toBeInstanceOf(HttpException);
    expect(refused.$transaction).not.toHaveBeenCalled();

    // Acknowledged: snapshot (recipient, destination, ack, expiry) and receipt in one transaction.
    const order: string[] = [];
    const created = {
      $executeRaw: jest.fn(),
      audit_export_snapshots: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          order.push('snapshot');
          return Promise.resolve({ ...data, manifest: {} });
        }),
      },
      audit_disclosure_receipts: {
        create: jest.fn(() => {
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
    await service(created, {} as AuditIntegrityAlertService).createSnapshot(
      actorOf(),
      dto as never,
    );
    const data = created.audit_export_snapshots.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      recipient: 'counsel',
      destination: 'secure-share',
      purpose: 'LEGAL_HOLD',
    });
    expect(data.irreversible_ack_at).toBeInstanceOf(Date);
    expect(
      (data.expires_at as Date).getTime() - (data.created_at as Date).getTime(),
    ).toBe(AUDIT_EXPORT_LIMITS.snapshotTtlMs);
    expect(order).toEqual(['snapshot', 'receipt']);

    // Retrieval revalidation and the concurrency limit: no receipt, no read.
    const cases: Array<
      [Record<string, unknown>, Partial<AuditExportActor>, number, string]
    > = [
      [
        { expires_at: new Date(Date.now() - 1) },
        {},
        0,
        'AUDIT.SNAPSHOT.EXPIRED',
      ],
      [{ requested_by: 'someone-else' }, {}, 0, 'AUDIT.EXPORT.NOT_FOUND'],
      [
        { organization_id: SCHOOL_ORG },
        {
          organizationScope: {
            tenantWide: false,
            organizationIds: [OTHER_ORG],
          },
        },
        0,
        'AUDIT.EXPORT.NOT_FOUND',
      ],
      [{ manifest_digest: 'e'.repeat(64) }, {}, 0, 'AUDIT.EXPORT.NOT_FOUND'],
      [
        {},
        {},
        AUDIT_EXPORT_LIMITS.maxConcurrentExportsPerTenant,
        'AUDIT.EXPORT.LIMIT_REACHED',
      ],
    ];
    for (const [snap, actor, active, code] of cases) {
      const prisma = downloadPrisma(snapshotRow(snap), active);
      const err = await service(prisma)
        .openDownload(actorOf(actor), 'snap-1')
        .catch((e: unknown) => e);
      expect(codeOf(err)).toBe(code);
      expect(prisma.audit_disclosure_receipts.create).not.toHaveBeenCalled();
      expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
    }

    // A valid retrieval commits the DOWNLOAD receipt before any byte is streamed.
    const ok = downloadPrisma(snapshotRow());
    const artifact = await service(ok).openDownload(actorOf(), 'snap-1');
    expect(
      ok.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'DOWNLOAD',
      purpose: 'LEGAL_HOLD',
      snapshot_id: 'snap-1',
    });
    const verifyReads = ok.audit_logs.findMany.mock.calls.length;
    const lines: string[] = [];
    for await (const line of artifact.body) lines.push(line);
    expect(ok.audit_logs.findMany.mock.calls.length).toBeGreaterThan(
      verifyReads,
    );
    expect(JSON.parse(lines[0]).type).toBe('manifest');
  });
});
