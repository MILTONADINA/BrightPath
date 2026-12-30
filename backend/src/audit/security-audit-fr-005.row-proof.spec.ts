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
 * Row proof, BPB-SECURITY-AUDIT feature 78 FR-005 (BP-AUDIT-EXPORT-001,
 * BP-EXPORT-DOWNLOAD-001): every retrieval revalidates the stated purpose
 * against the current authority at download time. A changed, invalid or
 * missing purpose/authority refuses the download with the identity-opaque
 * AUDIT.EXPORT.NOT_AUTHORIZED, records a DENIED disclosure receipt carrying
 * no payload, and releases no bytes.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const FUTURE = () => new Date(Date.now() + 60 * 60_000);
const SUPPORT_ID = 'support-1';
const GRANT_ID = 'grant-1';

const tenantActor: AuditExportActor = {
  tenantId: TENANT,
  userId: 'admin-1',
  support: false,
  grantId: null,
  organizationScope: { tenantWide: true, organizationIds: [] },
  correlationId: 'corr-1',
};

const supportActor: AuditExportActor = {
  tenantId: TENANT,
  userId: SUPPORT_ID,
  support: true,
  grantId: GRANT_ID,
  organizationScope: { tenantWide: true, organizationIds: [] },
  correlationId: 'corr-2',
};

function snapshot(
  over: Record<string, unknown> = {},
  manifestOver: Record<string, unknown> = {},
) {
  const purpose = (over.purpose as string | undefined) ?? 'LEGAL_HOLD';
  const manifest = buildAuditExportManifest(
    {
      snapshot_id: 'snap-1',
      chain_scope: TENANT,
      tenant_id: TENANT,
      organization_id: null,
      purpose,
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
      ...manifestOver,
    },
    hmacAuditCheckpointSigner('test-key', Buffer.from('k')).sign,
  );
  return {
    id: 'snap-1',
    tenant_id: TENANT,
    organization_id: null,
    requested_by: 'admin-1',
    purpose,
    window_start: new Date('2026-11-01T00:00:00Z'),
    window_end: new Date('2026-11-02T00:00:00Z'),
    manifest,
    manifest_digest: manifest.digest,
    expires_at: FUTURE(),
    ...over,
  };
}

function grant(over: Record<string, unknown> = {}) {
  return {
    id: GRANT_ID,
    tenant_id: TENANT,
    grantee_id: SUPPORT_ID,
    requester_id: 'requester-1',
    approver_id: 'approver-1',
    purpose: 'LEGAL_HOLD',
    approved_at: new Date(Date.now() - 60_000),
    expires_at: FUTURE(),
    revoked_at: null,
    ...over,
  };
}

function build(
  snap: ReturnType<typeof snapshot>,
  opts: { actor?: AuditExportActor; grantRow?: unknown } = {},
) {
  const requester = (opts.actor ?? tenantActor).userId;
  const prisma = {
    audit_export_snapshots: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ ...snap, requested_by: requester }),
    },
    audit_exceptional_grants: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.grantRow === undefined ? grant() : opts.grantRow,
        ),
    },
    audit_disclosure_receipts: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'r-1' }),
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
    asPrisma(prisma),
    hmacAuditCheckpointSigner('test-key', Buffer.from('k')),
    unavailableAuditCheckpointMirror,
    asAlerts(alerts),
  );
  return { service, prisma, actor: opts.actor ?? tenantActor };
}

const failureOf = (e: unknown) => e as HttpException;
const bodyOf = (e: unknown) =>
  failureOf(e).getResponse() as { code: string; details?: unknown };

/** Narrows the Prisma/alert doubles to the constructor types (type-only, no runtime effect). */
function asPrisma(prisma: object): PrismaService {
  return prisma as PrismaService;
}
function asAlerts(alerts: object): AuditIntegrityAlertService {
  return alerts as AuditIntegrityAlertService;
}

describe('FR-005 BP-AUDIT-EXPORT-001 download purpose revalidation (purpose revalidation part; the other FR-005 parts are proven by feature-78-audit-export-lifecycle.spec.ts and the portal AuditExportWizard/AuditExportResult tests)', () => {
  beforeEach(() => {
    (verifyAuditCohort as jest.Mock).mockReset();
    (verifyAuditCohort as jest.Mock).mockResolvedValue({
      status: 'VERIFIED',
      fact_count: 2,
      head_hash: 'h',
    });
  });

  it('refuses a support download when the current grant purpose differs from the stated purpose', async () => {
    const { service, prisma, actor } = build(
      snapshot({ purpose: 'LEGAL_HOLD' }),
      {
        actor: supportActor,
        grantRow: grant({ purpose: 'INCIDENT_INVESTIGATION' }),
      },
    );
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(failureOf(err).getStatus()).toBe(403);
    expect(bodyOf(err).code).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
    expect(verifyAuditCohort).not.toHaveBeenCalled();
    expect(prisma.audit_disclosure_receipts.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({ kind: 'DENIED', snapshot_id: 'snap-1' });
  });

  it('refuses when the purpose recorded in the manifest was changed after the snapshot was created', async () => {
    const { service, prisma, actor } = build(
      snapshot({ purpose: 'LEGAL_HOLD' }, { purpose: 'RETENTION' }),
    );
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(bodyOf(err).code).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
    expect(verifyAuditCohort).not.toHaveBeenCalled();
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data.kind,
    ).toBe('DENIED');
  });

  it('refuses a stored purpose that is no longer in the export purpose catalogue', async () => {
    const { service, actor } = build(snapshot({ purpose: 'ARCHIVE' }));
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(bodyOf(err).code).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('refuses a missing purpose', async () => {
    const { service, actor } = build(
      snapshot({ purpose: '' }, { purpose: '' }),
    );
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(bodyOf(err).code).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('refuses a support download when the grant it relied on no longer exists', async () => {
    const { service, actor } = build(snapshot(), {
      actor: supportActor,
      grantRow: null,
    });
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(bodyOf(err).code).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('refuses a support download when the grant has expired since it was used', async () => {
    const { service, actor } = build(snapshot(), {
      actor: supportActor,
      grantRow: grant({ expires_at: new Date(Date.now() - 1000) }),
    });
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(bodyOf(err).code).toBe('AUDIT.EXPORT.NOT_AUTHORIZED');
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('keeps the denial identity-opaque: no purpose, snapshot id or count in the response', async () => {
    const { service, actor } = build(
      snapshot({ purpose: 'LEGAL_HOLD' }, { purpose: 'RETENTION' }),
    );
    const err = await service
      .openDownload(actor, 'snap-1')
      .catch((e: unknown) => e);
    expect(bodyOf(err).details ?? null).toBeNull();
    expect(JSON.stringify(bodyOf(err))).not.toMatch(
      /LEGAL_HOLD|RETENTION|snap-1/,
    );
  });

  it('still releases a download when the stated purpose matches the current support grant', async () => {
    const { service, prisma, actor } = build(snapshot(), {
      actor: supportActor,
      grantRow: grant({ purpose: 'LEGAL_HOLD' }),
    });
    const artifact = await service.openDownload(actor, 'snap-1');
    expect(artifact.filename).toBe('audit-evidence-snap-1.ndjson');
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({ kind: 'DOWNLOAD', purpose: 'LEGAL_HOLD' });
  });

  it('still releases a tenant download for an unchanged catalogue purpose', async () => {
    const { service, prisma, actor } = build(
      snapshot({ purpose: 'RETENTION' }),
    );
    const artifact = await service.openDownload(actor, 'snap-1');
    expect(artifact.filename).toBe('audit-evidence-snap-1.ndjson');
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({ kind: 'DOWNLOAD', purpose: 'RETENTION' });
  });
});
