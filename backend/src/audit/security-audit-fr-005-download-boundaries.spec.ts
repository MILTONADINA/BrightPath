/**
 * Feature 78 FR-005: the tenant download limit holds under parallel requests,
 * and authority is re-checked before each further page of an artifact.
 */
import { Test } from '@nestjs/testing';
import { buildAuditExportManifest } from '../common/graph-security-audit-policy-helper';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  hmacAuditCheckpointSigner,
  unavailableAuditCheckpointMirror,
} from './audit-checkpoint.port';
import type { AuditExportActor } from './audit-export.helper';
import { AuditExportService } from './audit-export.service';
import { verifyAuditCohort } from './audit-export-stream.helper';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';

jest.mock('./audit-export-stream.helper', () => ({
  ...jest.requireActual('./audit-export-stream.helper'),
  verifyAuditCohort: jest.fn(),
}));
const mockReadPage = jest.fn();
jest.mock('./audit-chain.helper', () => ({
  ...jest.requireActual('./audit-chain.helper'),
  readAuditChainPage: (...args: unknown[]) => mockReadPage(...args),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const signer = hmacAuditCheckpointSigner('test-key', Buffer.from('k'));
const WINDOW = ['2026-11-01T00:00:00.000Z', '2026-11-02T00:00:00.000Z'];
const manifest = buildAuditExportManifest(
  {
    snapshot_id: 'snap-1',
    chain_scope: TENANT,
    tenant_id: TENANT,
    organization_id: null,
    purpose: 'LEGAL_HOLD',
    window_start: WINDOW[0],
    window_end: WINDOW[1],
    upper_sequence: 2,
    policy_version: 'p1',
    first_sequence: 1,
    last_sequence: 2,
    first_prev_hash: null,
    head_hash: 'h',
    fact_count: 2,
    declared_total: 2,
    checkpoint: { id: 'cp-1', through_sequence: 2, head_hash: 'h' },
    created_at: WINDOW[1],
  },
  signer.sign,
);
const snapshot = {
  id: 'snap-1',
  tenant_id: TENANT,
  organization_id: null,
  requested_by: 'admin-1',
  purpose: 'LEGAL_HOLD',
  window_start: new Date(WINDOW[0]),
  window_end: new Date(WINDOW[1]),
  first_sequence: BigInt(1),
  upper_sequence: BigInt(2),
  manifest,
  manifest_digest: manifest.digest,
  expires_at: new Date(Date.now() + 3_600_000),
};
const actor = (over: Partial<AuditExportActor> = {}): AuditExportActor => ({
  tenantId: TENANT,
  userId: 'admin-1',
  support: false,
  grantId: null,
  organizationScope: { tenantWide: true, organizationIds: [] },
  correlationId: null,
  ...over,
});

async function build(counts: number[] = [0, 0]) {
  const steps: string[] = [];
  const receipts: Array<{ kind: string; snapshot_id: string | null }> = [];
  const places = [...counts];
  const tables = {
    audit_export_snapshots: {
      findFirst: jest.fn().mockResolvedValue(snapshot),
    },
    audit_disclosure_receipts: {
      count: jest.fn(() => {
        steps.push('count');
        return Promise.resolve(places.shift() ?? 0);
      }),
      create: jest.fn(
        ({ data }: { data: { kind: string; snapshot_id: string | null } }) => {
          steps.push(`receipt:${data.kind}`);
          receipts.push(data);
          return Promise.resolve({ id: 'r-1' });
        },
      ),
    },
    audit_chain_checkpoints: { findFirst: jest.fn().mockResolvedValue(null) },
    $executeRaw: jest.fn((_sql: TemplateStringsArray, key: string) => {
      steps.push(`lock:${key}`);
      return Promise.resolve(1);
    }),
  };
  const prisma = {
    ...tables,
    $transaction: jest.fn((work: (tx: typeof tables) => Promise<unknown>) => {
      steps.push('begin');
      return work(tables);
    }),
  };
  const module = await Test.createTestingModule({
    providers: [
      AuditExportService,
      { provide: PrismaService, useValue: prisma },
      { provide: AUDIT_CHECKPOINT_SIGNER, useValue: signer },
      {
        provide: AUDIT_CHECKPOINT_MIRROR,
        useValue: unavailableAuditCheckpointMirror,
      },
      {
        provide: AuditIntegrityAlertService,
        useValue: { recordBreak: jest.fn() },
      },
    ],
  }).compile();
  return { service: module.get(AuditExportService), steps, receipts };
}

const lines = async (body: AsyncGenerator<string>) => {
  const out: Array<{ type: string; fact_count?: number }> = [];
  for await (const line of body) out.push(JSON.parse(line));
  return out.map((line) => line.type);
};

beforeEach(() => {
  jest
    .mocked(verifyAuditCohort)
    .mockResolvedValue({ status: 'VERIFIED', fact_count: 2, head_hash: 'h' });
  // One fact per page, outside the window, so each is withheld: two pages.
  mockReadPage.mockImplementation(
    (_prisma: unknown, _tenant: string, from: number) =>
      Promise.resolve([
        {
          sequence: BigInt(from),
          created_at: new Date('2020-01-01'),
          school_id: null,
          prev_hash: 'p',
          event_hash: 'e',
        },
      ]),
  );
});

describe('FR-005 the tenant download limit holds under parallel requests', () => {
  it('refuses when a parallel request took the last place before the receipt', async () => {
    const { service, receipts } = await build([0, 3]);
    await expect(service.openDownload(actor(), 'snap-1')).rejects.toMatchObject(
      { code: 'AUDIT.EXPORT.LIMIT_REACHED' },
    );
    expect(receipts).toEqual([]);
  });

  it('counts again and takes the place under the tenant lock, in one transaction', async () => {
    const { service, steps } = await build();
    await service.openDownload(actor(), 'snap-1');
    expect(steps).toEqual([
      'count',
      'begin',
      `lock:audit-export:${TENANT}`,
      'count',
      'receipt:DOWNLOAD',
    ]);
  });
});

describe('FR-005 authority is re-checked at each page boundary', () => {
  it('sends every page while the requester is still authorized', async () => {
    const { service } = await build();
    const revalidate = jest.fn().mockResolvedValue(undefined);
    const artifact = await service.openDownload(
      actor({ revalidate }),
      'snap-1',
    );
    expect(await lines(artifact.body)).toEqual([
      'manifest',
      'fact',
      'fact',
      'end',
    ]);
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(revalidate).toHaveBeenCalledWith(null);
  });

  it.each([
    ['the authority is revoked mid-download', jest.fn().mockRejectedValue(1)],
    ['nothing can re-check it', undefined],
  ])('stops and records the stop when %s', async (_name, revalidate) => {
    const { service, receipts } = await build();
    const artifact = await service.openDownload(
      actor({ revalidate }),
      'snap-1',
    );
    expect(await lines(artifact.body)).toEqual(['manifest', 'fact', 'stopped']);
    expect(receipts.map((r) => [r.kind, r.snapshot_id])).toEqual([
      ['DOWNLOAD', 'snap-1'],
      ['DENIED', 'snap-1'],
    ]);
  });
});

describe('FR-005 the re-check runs the route decision again on current data', () => {
  type RoleRow = { role: string; organization_id: string };
  const rows: { roles: RoleRow[] } = { roles: [] };
  const held = [{ role: 'admin', organization_id: SCHOOL }];
  async function tenantActor() {
    const prisma = await prismaStub({
      user_roles: {
        findMany: jest.fn(() => Promise.resolve(rows.roles)),
      },
      audit_disclosure_receipts: { create: jest.fn() },
    });
    return resolveSecurityAuditActor(
      prisma,
      { holds: (roles) => roles.includes('admin') },
      {
        user: { sub: 'admin-1', tenant_id: TENANT },
        userRoles: ['admin'],
        organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
      },
      {
        operation: 'EXPORT',
        capability: 'audit.export',
        route: 'GET /audit-logs/exports/:id/download',
      },
    );
  }

  it('passes while the role still covers the school', async () => {
    rows.roles = held;
    const current = await tenantActor();
    await expect(current.revalidate?.(SCHOOL)).resolves.toBeUndefined();
  });

  it.each<[string, RoleRow[], string]>([
    ['the role is gone', [], 'AUDIT.EXPORT.NOT_AUTHORIZED'],
    [
      'the role moved to another school',
      [{ role: 'admin', organization_id: 'x' }],
      'AUDIT.EXPORT.NOT_FOUND',
    ],
  ])('refuses once %s', async (_name, now, code) => {
    rows.roles = held;
    const current = await tenantActor();
    rows.roles = now;
    await expect(current.revalidate?.(SCHOOL)).rejects.toMatchObject({ code });
  });
});
