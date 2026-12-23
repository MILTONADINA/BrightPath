import 'reflect-metadata';
import { HttpException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditExportService } from './audit-export.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import type { AuditExportActor } from './audit-export.helper';
import { unavailableAuditCheckpointMirror } from './audit-checkpoint.port';
import { SecurityAuditCreateExportDto } from './dto/security-audit.dto';
import {
  auditManifestDigest,
  buildAuditExportManifest,
  type AuditExportManifest,
} from '../common/graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  testCheckpoint,
  testSign,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';

/**
 * Feature 78 FR-005 (BP-AUDIT-EXPORT-001, BP-EXPORT-DOWNLOAD-001): retrieval
 * revalidates artifact identity, and a blank recipient or destination is not
 * a confirmation. The manifests are built and signed by the product builder,
 * and the real service, chain verifier and alert service run; only Prisma,
 * the signing key and the checkpoint mirror are doubled.
 */
const SNAPSHOT_ID = '99999999-9999-4999-8999-999999999999';
const SCHOOL_ORG = 'abcdefab-cdef-4abc-8def-abcdefabcdef';
const signer = { keyRef: 'k', sign: testSign, verify: testVerify };

const actor: AuditExportActor = {
  tenantId: TEST_TENANT,
  userId: 'admin-1',
  support: false,
  grantId: null,
  organizationScope: { tenantWide: true, organizationIds: [] },
  correlationId: 'corr-1',
};

const WINDOW_START = '2026-10-31T00:00:00.000Z';
const WINDOW_END = '2026-11-03T00:00:00.000Z';

function manifestOf(
  over: Partial<Parameters<typeof buildAuditExportManifest>[0]> = {},
): AuditExportManifest {
  const chain = buildTestChain(5);
  return buildAuditExportManifest(
    {
      snapshot_id: SNAPSHOT_ID,
      chain_scope: TEST_TENANT,
      tenant_id: TEST_TENANT,
      organization_id: null,
      purpose: 'LEGAL_HOLD',
      window_start: WINDOW_START,
      window_end: WINDOW_END,
      upper_sequence: 5,
      policy_version: 'p1',
      first_sequence: 1,
      last_sequence: 5,
      first_prev_hash: chain[0].prev_hash,
      head_hash: chain[4].event_hash,
      fact_count: 5,
      declared_total: 9,
      checkpoint: {
        id: 'cp-1',
        through_sequence: 5,
        head_hash: chain[4].event_hash,
      },
      created_at: '2026-11-10T00:00:00.000Z',
      ...over,
    },
    testSign,
  );
}

function snapshotRow(
  manifest: AuditExportManifest,
  over: Record<string, unknown> = {},
) {
  return {
    id: SNAPSHOT_ID,
    tenant_id: TEST_TENANT,
    organization_id: null,
    requested_by: 'admin-1',
    purpose: 'LEGAL_HOLD',
    window_start: new Date(WINDOW_START),
    window_end: new Date(WINDOW_END),
    first_sequence: 1n,
    upper_sequence: 5n,
    manifest,
    manifest_digest: manifest.digest,
    expires_at: new Date(Date.now() + 60_000),
    ...over,
  };
}

function harness(snap: ReturnType<typeof snapshotRow>) {
  const chain = buildTestChain(5);
  const cp = testCheckpoint(chain);
  const prisma = {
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
    // The download place is taken in one transaction over these same tables.
    $executeRaw: jest.fn(),
    $transaction: jest.fn(function (
      this: unknown,
      work: (tx: unknown) => unknown,
    ) {
      return work(this);
    }),
    audit_logs: {
      findMany: jest.fn(
        ({ where }: { where: { sequence: { gte: number; lte: number } } }) =>
          Promise.resolve(
            chain
              .filter(
                (f) =>
                  f.sequence >= Number(where.sequence.gte) &&
                  f.sequence <= Number(where.sequence.lte),
              )
              .map((f) => ({
                ...f,
                created_at: new Date(f.created_at),
                sequence: BigInt(f.sequence),
                changes: { amount: String(f.sequence) },
                ip_address: null,
                user_agent: null,
              })),
          ),
      ),
    },
  };
  const service = new AuditExportService(
    prisma as never,
    signer,
    unavailableAuditCheckpointMirror,
    new AuditIntegrityAlertService(prisma as never),
  );
  return { service, prisma };
}

async function assertRefusedAsTampered(
  snap: ReturnType<typeof snapshotRow>,
): Promise<void> {
  const { service, prisma } = harness(snap);
  const err = await service
    .openDownload(actor, SNAPSHOT_ID)
    .catch((e: unknown) => e);
  expect(err).toBeInstanceOf(HttpException);
  expect((err as HttpException).getStatus()).toBe(409);
  expect((err as HttpException).getResponse()).toMatchObject({
    code: 'AUDIT.INTEGRITY.BREAK',
    details: { sequence: null, class: 'MANIFEST_MISMATCH' },
  });
  expect(prisma.audit_disclosure_receipts.create).not.toHaveBeenCalled();
  expect(prisma.audit_logs.findMany).not.toHaveBeenCalled();
  expect(prisma.audit_verification_runs.create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        tenant_id: TEST_TENANT,
        mode: 'EXPORT',
        result: 'BROKEN',
        break_class: 'MANIFEST_MISMATCH',
        from_sequence: 1n,
        through_sequence: 5n,
      }),
    }),
  );
}

/** Edits the signed body and re-derives every digest, as a database writer can. */
function redigested(
  manifest: AuditExportManifest,
  over: Partial<AuditExportManifest>,
): AuditExportManifest {
  const { digest: _digest, signature, ...body } = { ...manifest, ...over };
  return { ...body, digest: auditManifestDigest(body), signature };
}

async function linesOf(body: AsyncGenerator<string>): Promise<string[]> {
  const lines: string[] = [];
  for await (const line of body) lines.push(line);
  return lines;
}

describe('feature 78 BP-AUDIT-EXPORT-001 BP-EXPORT-DOWNLOAD-001 FR-005 artifact identity part: retrieval releases only the signed artifact of this snapshot', () => {
  it('refuses a manifest relabelled COMPLETE with its digests recomputed but not re-signed', async () => {
    const forged = redigested(manifestOf(), {
      completeness: 'COMPLETE',
      declared_total: 5,
    });
    await assertRefusedAsTampered(snapshotRow(forged));
  });

  it('refuses a manifest whose tail was cut while its digest field was left alone', async () => {
    const signed = manifestOf();
    const cut: AuditExportManifest = {
      ...signed,
      last_sequence: 2,
      head_hash: buildTestChain(5)[1].event_hash,
      fact_count: 2,
    };
    await assertRefusedAsTampered(snapshotRow(cut));
  });

  it('refuses a validly signed manifest of another snapshot placed on this row', async () => {
    const other = manifestOf({
      snapshot_id: '88888888-8888-4888-8888-888888888888',
    });
    await assertRefusedAsTampered(snapshotRow(other));
  });

  it('refuses when the row was widened from one school to the whole tenant', async () => {
    const signed = manifestOf({ organization_id: SCHOOL_ORG });
    await assertRefusedAsTampered(
      snapshotRow(signed, { organization_id: null }),
    );
  });

  it('refuses when the row window no longer matches the signed window', async () => {
    await assertRefusedAsTampered(
      snapshotRow(manifestOf(), {
        window_start: new Date('2020-01-01T00:00:00Z'),
      }),
    );
  });

  it('refuses when only the row window end no longer matches the signed window', async () => {
    await assertRefusedAsTampered(
      snapshotRow(manifestOf(), {
        window_end: new Date('2027-01-01T00:00:00Z'),
      }),
    );
  });

  it('refuses a validly signed manifest that names another tenant', async () => {
    const foreign = manifestOf({
      tenant_id: '77777777-7777-4777-8777-777777777777',
    });
    await assertRefusedAsTampered(snapshotRow(foreign));
  });

  it('still releases the intact artifact, receipt first, after a key-reordered JSON round trip and an upper-case school id in the request', async () => {
    const signed = manifestOf({ organization_id: SCHOOL_ORG.toUpperCase() });
    // jsonb does not keep key order.
    const stored = Object.fromEntries(
      Object.entries(JSON.parse(JSON.stringify(signed)) as object).reverse(),
    ) as AuditExportManifest;
    const { service, prisma } = harness(
      snapshotRow(stored, { organization_id: SCHOOL_ORG }),
    );
    const artifact = await service.openDownload(actor, SNAPSHOT_ID);
    expect(prisma.audit_disclosure_receipts.create.mock.calls[0]).toMatchObject(
      [{ data: { kind: 'DOWNLOAD' } }],
    );
    expect(prisma.audit_verification_runs.create).not.toHaveBeenCalled();
    const lines = await linesOf(artifact.body);
    expect(JSON.parse(lines[0])).toMatchObject({
      type: 'manifest',
      manifest: { snapshot_id: SNAPSHOT_ID, completeness: 'PARTIAL' },
    });
    expect(JSON.parse(lines[lines.length - 1])).toMatchObject({
      type: 'end',
      fact_count: 5,
    });
  });
});

describe('feature 78 BP-AUDIT-EXPORT-001 BP-EXPORT-001 FR-005 recipient and destination confirmation', () => {
  const body = {
    intent_id: '33333333-3333-4333-8333-333333333333',
    purpose: 'LEGAL_HOLD',
    purpose_reference: 'LH-1',
    window_start: '2026-11-01T00:00:00.000Z',
    window_end: '2026-11-02T00:00:00.000Z',
    irreversible_disclosure_acknowledged: true,
  };
  const rejected = async (recipient: string, destination: string) =>
    (
      await validate(
        plainToInstance(SecurityAuditCreateExportDto, {
          ...body,
          recipient,
          destination,
        }),
      )
    ).map((e) => e.property);

  it('refuses a recipient or destination made only of whitespace', async () => {
    expect(await rejected('   ', 'secure-share')).toEqual(['recipient']);
    expect(await rejected('counsel', ' \t\n')).toEqual(['destination']);
    expect(await rejected('counsel', 'secure-share')).toEqual([]);
  });
});
