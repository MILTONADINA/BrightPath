import { CohortExportLifecycleService } from './cohort-export-lifecycle.service';
import { checkSourceAgainstSnapshot } from './cohort-export-snapshot.helper';
import {
  UnavailableCohortExportArtifactStore,
  UnavailableCohortExportIssuer,
} from './cohort-export-ports';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./cohort-export-scope.helper', () => ({
  cohortExportVisibleWhere: jest.fn(
    (_a: unknown, _g: unknown, where: object) => ({ ...where, visible: true }),
  ),
}));

const actor = {
  tenantId: 't1',
  actorId: 'u1',
  roles: [],
  scope: { tenantWide: true, organizationIds: [] },
} as never;
const jobRow = (state: string, failure: string | null = null) => ({
  id: 'e1',
  purpose: 'x',
  catalogue_operation_id: 'op',
  state,
  failure_reason: failure,
  completeness: null,
  cohort_row_count: 0,
  truncation_evidence: null,
  as_of: null,
  expires_at: null,
  state_changed_at: new Date(),
  official_document: false,
  organization_id: 'o1',
});

function build(row: unknown, claimed = 1) {
  const tx = {
    export_jobs: {
      updateMany: jest.fn().mockResolvedValue({ count: claimed }),
      findFirstOrThrow: jest
        .fn()
        .mockResolvedValue(jobRow('FAILED', 'CANCELLED')),
    },
    export_retrievals: { updateMany: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    export_jobs: { findFirst: jest.fn().mockResolvedValue(row) },
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    service: new CohortExportLifecycleService(prisma as never, {} as never),
  };
}

describe('CohortExportLifecycleService decisions', () => {
  it('cancel is a replay-safe no-op for an already cancelled export', async () => {
    const { service, prisma } = build(jobRow('FAILED', 'CANCELLED'));
    await expect(service.cancel(actor, 'e1')).resolves.toMatchObject({
      state: 'FAILED',
      failure_reason: 'CANCELLED',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.export_jobs.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'e1',
      requester_id: 'u1',
      visible: true,
    });
  });

  it('cancel refuses a READY export and revoke refuses a non-revocable one', async () => {
    await expect(
      build(jobRow('READY')).service.cancel(actor, 'e1'),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_STATE_CONFLICT });
    await expect(
      build(jobRow('GENERATING')).service.revoke(actor, 'e1'),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_STATE_CONFLICT });
  });

  it('revoke of an already revoked export replays without writing', async () => {
    const { service, prisma } = build(jobRow('REVOKED_FOR_FUTURE_ACCESS'));
    await expect(service.revoke(actor, 'e1')).resolves.toMatchObject({
      state: 'REVOKED_FOR_FUTURE_ACCESS',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a lost compare-and-set aborts before revoking retrievals or auditing', async () => {
    const { service, tx } = build(jobRow('READY'), 0);
    await expect(service.revoke(actor, 'e1')).rejects.toMatchObject({
      code: ErrorCode.EXPORT_STATE_CONFLICT,
    });
    expect(tx.export_jobs.updateMany.mock.calls[0][0].where).toEqual({
      id: 'e1',
      tenant_id: 't1',
      organization_id: 'o1',
      state: { in: ['READY', 'PARTIAL'] },
    });
    expect(tx.export_retrievals.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('cancel on a live export revokes retrievals and audits that no bytes were recalled', async () => {
    const { service, tx } = build(jobRow('GENERATING'));
    await expect(service.cancel(actor, 'e1')).resolves.toMatchObject({
      failure_reason: 'CANCELLED',
    });
    expect(
      tx.export_retrievals.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      export_id: 'e1',
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });
});

describe('checkSourceAgainstSnapshot scope enforcement', () => {
  const snapshot = {
    members: [
      { source_id: 'a', source_version: '1', organization_id: 'o1' },
      { source_id: 'b', source_version: '1', organization_id: 'o1' },
    ],
  } as never;
  const row = (id: string, version = '1', org = 'o1', tenant = 't1') => ({
    source_id: id,
    source_version: version,
    organization_id: org,
    tenant_id: tenant,
  });

  it('refuses rows from another tenant or school, extra rows, missing and changed rows', () => {
    expect(
      checkSourceAgainstSnapshot(snapshot, [row('a'), row('b')], 't1'),
    ).toEqual({ ok: true });
    expect(
      checkSourceAgainstSnapshot(
        snapshot,
        [row('a', '1', 'o1', 'other')],
        't1',
      ),
    ).toMatchObject({ reason: 'CROSS_SCOPE_ROW' });
    expect(
      checkSourceAgainstSnapshot(
        snapshot,
        [row('a', '1', 'o2'), row('b')],
        't1',
      ),
    ).toMatchObject({ reason: 'CROSS_SCOPE_ROW' });
    expect(
      checkSourceAgainstSnapshot(
        snapshot,
        [row('a'), row('b'), row('c')],
        't1',
      ),
    ).toMatchObject({ reason: 'CROSS_SCOPE_ROW' });
    expect(checkSourceAgainstSnapshot(snapshot, [row('a')], 't1')).toEqual({
      ok: false,
      reason: 'SOURCE_MISSING',
      changed_count: 1,
    });
    expect(
      checkSourceAgainstSnapshot(
        snapshot,
        [row('a', '2'), row('b', '3')],
        't1',
      ),
    ).toEqual({ ok: false, reason: 'SOURCE_CHANGED', changed_count: 2 });
  });
});

describe('unavailable export ports fail closed', () => {
  it('artifact store refuses writes and reads but removal is a no-op', async () => {
    const store = new UnavailableCohortExportArtifactStore();
    await expect(store.put()).rejects.toThrow('not configured');
    await expect(store.readChunk()).rejects.toThrow('not configured');
    await expect(store.remove()).resolves.toBeUndefined();
  });

  it('issuer has no key and cannot sign', async () => {
    const issuer = new UnavailableCohortExportIssuer();
    await expect(issuer.currentKey()).resolves.toBeNull();
    await expect(issuer.sign()).rejects.toThrow('not configured');
  });
});
