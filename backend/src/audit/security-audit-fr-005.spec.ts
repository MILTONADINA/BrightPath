import { HttpException } from '@nestjs/common';
import { AuditExportService } from './audit-export.service';
import { verifyAuditCohort } from './audit-export-stream.helper';
import type { AuditExportActor } from './audit-export.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import {
  unavailableAuditCheckpointMirror,
  hmacAuditCheckpointSigner,
} from './audit-checkpoint.port';
import { buildAuditExportManifest } from '../common/graph-security-audit-policy-helper';

jest.mock('./audit-export-stream.helper', () => ({
  verifyAuditCohort: jest.fn(),
  auditExportNdjson: jest.fn(() =>
    (async function* () {
      yield 'line\n';
    })(),
  ),
}));

/**
 * FR-005: BP-EXPORT-001 / BP-EXPORT-DOWNLOAD-001 lifecycle. Retrieval
 * revalidates requester and artifact identity, enforces expiry and the
 * concurrency limit, refuses a tampered cohort with no bytes, and commits
 * the disclosure receipt (the byte capability) before the stream exists.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const actor: AuditExportActor = {
  tenantId: TENANT,
  userId: 'admin-1',
  support: false,
  grantId: null,
  organizationScope: { tenantWide: true, organizationIds: [] },
  correlationId: 'corr-1',
};

function snapshot(over: Record<string, unknown> = {}) {
  const manifest = buildAuditExportManifest(
    {
      snapshot_id: 'snap-1',
      chain_scope: TENANT,
      tenant_id: TENANT,
      organization_id: null,
      purpose: 'LEGAL_HOLD',
      window_start: '2026-11-01T00:00:00.000Z',
      window_end: '2026-11-02T00:00:00.000Z',
      upper_sequence: 2,
      policy_version: 'p1',
      first_sequence: 1,
      last_sequence: 2,
      first_prev_hash: null,
      head_hash: 'h',
      fact_count: 2,
      declared_total: 2,
      checkpoint: { id: 'cp-1', through_sequence: 2, head_hash: 'h' },
      created_at: '2026-11-02T00:00:00.000Z',
    },
    hmacAuditCheckpointSigner('test-key', Buffer.from('k')).sign,
  );
  return {
    id: 'snap-1',
    tenant_id: TENANT,
    organization_id: null,
    requested_by: 'admin-1',
    purpose: 'LEGAL_HOLD',
    window_start: new Date('2026-11-01T00:00:00Z'),
    window_end: new Date('2026-11-02T00:00:00Z'),
    manifest,
    manifest_digest: manifest.digest,
    expires_at: new Date(Date.now() + 60_000),
    ...over,
  };
}

function build(snap = snapshot(), activeDownloads = 0) {
  const calls: string[] = [];
  const prisma = {
    audit_export_snapshots: { findFirst: jest.fn().mockResolvedValue(snap) },
    audit_disclosure_receipts: {
      count: jest.fn().mockResolvedValue(activeDownloads),
      create: jest.fn().mockImplementation(() => {
        calls.push('receipt');
        return Promise.resolve({ id: 'r-1' });
      }),
    },
    audit_chain_checkpoints: { findFirst: jest.fn().mockResolvedValue(null) },
    // The download place is taken in one transaction over these same tables.
    $executeRaw: jest.fn(),
    $transaction: jest.fn(function (
      this: unknown,
      work: (tx: unknown) => unknown,
    ) {
      return work(this);
    }),
  };
  const alerts = { recordBreak: jest.fn().mockResolvedValue({ id: 'run-1' }) };
  const service = new AuditExportService(
    prisma as unknown as PrismaService,
    hmacAuditCheckpointSigner('test-key', Buffer.from('k')),
    unavailableAuditCheckpointMirror,
    alerts as unknown as AuditIntegrityAlertService,
  );
  return { service, prisma, alerts, calls };
}

const codeOf = (e: unknown) =>
  ((e as HttpException).getResponse() as { code: string }).code;

describe('FR-005 audit export lifecycle', () => {
  beforeEach(() => (verifyAuditCohort as jest.Mock).mockReset());

  it('answers AUDIT.SNAPSHOT.EXPIRED (410) after expiry', async () => {
    const { service } = build(
      snapshot({ expires_at: new Date(Date.now() - 1) }),
    );
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect((err as HttpException).getStatus()).toBe(410);
    expect(codeOf(err)).toBe('AUDIT.SNAPSHOT.EXPIRED');
  });

  it('revalidates the requester: another principal gets an opaque 404', async () => {
    const { service } = build(snapshot({ requested_by: 'someone-else' }));
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe('AUDIT.EXPORT.NOT_FOUND');
  });

  it('enforces at most 3 concurrent exports per tenant', async () => {
    const { service } = build(snapshot(), 3);
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe('AUDIT.EXPORT.LIMIT_REACHED');
  });

  it('stops on a tamper with a typed integrity failure and releases nothing', async () => {
    (verifyAuditCohort as jest.Mock).mockResolvedValue({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 2,
      index: 1,
    });
    const { service, prisma, alerts } = build();
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect((err as HttpException).getStatus()).toBe(409);
    expect((err as HttpException).getResponse()).toMatchObject({
      code: 'AUDIT.INTEGRITY.BREAK',
      details: { sequence: 2, class: 'MUTATION' },
    });
    expect(alerts.recordBreak).toHaveBeenCalled();
    expect(prisma.audit_disclosure_receipts.create).not.toHaveBeenCalled();
  });

  it('commits the DOWNLOAD receipt with a hashed 15-minute capability before bytes', async () => {
    (verifyAuditCohort as jest.Mock).mockResolvedValue({
      status: 'VERIFIED',
      fact_count: 2,
      head_hash: 'h',
    });
    const { service, prisma, calls } = build();
    const artifact = await service.openDownload(actor, 'snap-1');
    expect(calls).toEqual(['receipt']);
    const data = prisma.audit_disclosure_receipts.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      kind: 'DOWNLOAD',
      snapshot_id: 'snap-1',
      tenant_id: TENANT,
    });
    expect(data.capability_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(
      data.capability_expires_at.getTime() - Date.now(),
    ).toBeLessThanOrEqual(15 * 60_000);
    expect(artifact.filename).toBe('audit-evidence-snap-1.ndjson');
    expect(prisma.audit_export_snapshots.findFirst).toHaveBeenCalledWith({
      where: { id: 'snap-1', tenant_id: TENANT },
    });
  });
});
