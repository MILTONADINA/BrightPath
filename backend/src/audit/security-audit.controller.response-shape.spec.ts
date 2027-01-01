import { publishedBinarySuccess } from '../common/testing/binary-response.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { writeAuditCheckpoint } from './audit-chain.helper';
import { AuditExportService } from './audit-export.service';
import type { AuditExportActor } from './audit-export.helper';
import { captureAuditCohort } from './security-audit.helper';
import { SecurityAuditController } from './security-audit.controller';
import { streamAuditExportDownload } from './security-audit-routes.helper';

/**
 * INV-CONTRACT-023: snapshot create (first write and replay) and read publish
 * what `snapshotView` returns on rows shaped like `audit_export_snapshots`.
 * Sealing, checkpoint custody, cohort capture and receipts are stubbed. The
 * download route streams NDJSON bytes: its proof binds the published binary
 * 200 to the media type the StreamableFile really carries.
 */
jest.mock('./audit-chain.helper', () => ({
  ...jest.requireActual<object>('./audit-chain.helper'),
  sealPendingAuditFacts: jest.fn(async () => 0),
  writeAuditCheckpoint: jest.fn(),
}));
jest.mock('./security-audit.helper', () => ({
  ...jest.requireActual<object>('./security-audit.helper'),
  captureAuditCohort: jest.fn(),
}));
jest.mock('./audit-disclosure.helper', () => ({
  ...jest.requireActual<object>('./audit-disclosure.helper'),
  writeAuditDisclosureReceipt: jest.fn(async () => undefined),
}));

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const actor: AuditExportActor = {
  tenantId: TENANT,
  userId: '40000000-0000-4000-8000-000000000001',
  support: false,
  grantId: null,
  organizationScope: { tenantWide: true, organizationIds: [] },
  correlationId: 'corr-1',
};
const manifest = {
  digest: 'd'.repeat(64),
  completeness: 'COMPLETE',
  fact_count: 5,
  first_sequence: 1,
  last_sequence: 5,
};

function memoryPrisma() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (row: Record<string, unknown>, where: object) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  const client = {
    audit_export_snapshots: {
      findFirst: jest.fn(
        async ({ where }: { where: object }) =>
          rows.find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data };
        rows.push(row);
        return row;
      }),
    },
    // The per-intent lock.
    $executeRaw: jest.fn(),
    $transaction: jest.fn(
      async (fn: (tx: unknown) => unknown): Promise<unknown> => fn(client),
    ),
  };
  return { client, rows };
}

describe('INV-CONTRACT-023 audit export snapshot responses match the published DTO', () => {
  it('create, its replay, a school snapshot read and an expired read', async () => {
    jest.mocked(writeAuditCheckpoint).mockResolvedValue({
      id: 'c0000000-0000-4000-8000-000000000001',
      chain_scope: `tenant:${TENANT}`,
      through_sequence: 5,
      head_hash: 'h5',
      created_at: '2026-11-01T00:00:00.000Z',
      signature: 'sig',
    });
    jest.mocked(captureAuditCohort).mockResolvedValue({
      firstSequence: 1,
      upperSequence: 5,
      declaredTotal: 5,
      manifest,
    } as never);
    const { client, rows } = memoryPrisma();
    const signer = { keyRef: 'k', sign: () => 'sig', verify: () => true };
    const service = new AuditExportService(
      client as never,
      signer,
      { put: jest.fn(), get: jest.fn() },
      { recordRun: jest.fn(), recordBreak: jest.fn() } as never,
    );
    const dto = {
      intent_id: '80000000-0000-4000-8000-000000000001',
      tenant_id: TENANT,
      purpose: 'LEGAL_HOLD',
      purpose_reference: 'CASE-7',
      recipient: 'counsel@example.org',
      destination: 'case-file',
      irreversible_disclosure_acknowledged: true,
      window_start: '2026-10-01T00:00:00.000Z',
      window_end: '2026-11-01T00:00:00.000Z',
    };
    const created = await service.createSnapshot(actor, dto as never);
    const replayed = await service.createSnapshot(actor, dto as never);
    expect(replayed.id).toBe(created.id);
    rows.push(
      {
        ...rows[0],
        id: 'b0000000-0000-4000-8000-000000000002',
        organization_id: SCHOOL,
        scope_kind: 'SCHOOL',
        completeness: 'PARTIAL',
      },
      {
        ...rows[0],
        id: 'b0000000-0000-4000-8000-000000000003',
        expires_at: new Date('2026-01-01T00:00:00Z'),
      },
    );
    const school = await service.getSnapshot(
      actor,
      'b0000000-0000-4000-8000-000000000002',
    );
    const expired = await service.getSnapshot(
      actor,
      'b0000000-0000-4000-8000-000000000003',
    );
    expect([created.status, school.organization_id, expired.status]).toEqual([
      'READY',
      SCHOOL,
      'EXPIRED',
    ]);
    const mismatches = [
      ...[created, replayed].flatMap((body) =>
        routeResponseMismatches(SecurityAuditController, 'create', body),
      ),
      ...[school, expired].flatMap((body) =>
        routeResponseMismatches(SecurityAuditController, 'get', body),
      ),
    ];
    expect(mismatches).toEqual([]);
  });

  it('download: a binary 200 under the exact media type the stream sends', async () => {
    const exports = {
      openDownload: jest.fn(async () => ({
        body: ['{"kind":"manifest"}\n', '{"kind":"end"}\n'],
        filename: 'audit-export.ndjson',
      })),
    };
    const res = { setHeader: jest.fn() };
    const file = await streamAuditExportDownload(
      exports as never,
      actor,
      'b0000000-0000-4000-8000-000000000001',
      res as never,
    );
    const published = publishedBinarySuccess(
      SecurityAuditController,
      'download',
    );
    expect(published.binary).toBe(true);
    expect(published.produces).toEqual([file.getHeaders().type]);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });
});
