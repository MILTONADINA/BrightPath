jest.mock('./file-lifecycle-policy', () => ({
  ...jest.requireActual('./file-lifecycle-policy'),
  FILE_CONTENT_POLICY_APPROVED: true,
}));
jest.mock('./file-lifecycle-admission', () => ({
  assertFileOperationAdmitted: jest.fn(),
}));
jest.mock('../../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: jest.fn(
    async (
      _p: unknown,
      _n: string,
      _k: string[],
      fn: (tx: unknown) => unknown,
    ) => fn(txRef.current),
  ),
}));
const txRef: { current: any } = { current: null };

import { FileScanResultService } from './file-scan-result.service';
import { FILE_CONTENT_POLICY_VERSION } from './file-lifecycle-policy';

const FID = '99999999-9999-4999-8999-999999999999';
const dto = {
  outcome: 'CLEAN',
  policy_version: FILE_CONTENT_POLICY_VERSION,
  evidence_ref: 'ev-1',
} as any;
const scopeRow = { id: FID, tenant_id: 't1', organization_id: 'o1' };

function build(
  over: {
    target?: unknown;
    object?: unknown;
    same?: unknown;
    moved?: number;
  } = {},
) {
  const tx: any = {
    file_objects: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          'object' in over ? over.object : { id: FID, state: 'QUARANTINED' },
        ),
      updateMany: jest.fn().mockResolvedValue({ count: over.moved ?? 1 }),
    },
    file_scan_evidence: {
      findFirst: jest.fn().mockResolvedValue(over.same ?? null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  txRef.current = tx;
  const prisma: any = {
    file_objects: {
      findUnique: jest
        .fn()
        .mockResolvedValue('target' in over ? over.target : scopeRow),
    },
  };
  return { tx, prisma, service: new FileScanResultService(prisma) };
}

describe('FileScanResultService edge paths', () => {
  it('answers FILE_NOT_FOUND for an unknown object without opening a lock', async () => {
    const { service, tx } = build({ target: null });
    await expect(service.record(FID, dto)).rejects.toMatchObject({
      code: 'FILE.NOT_FOUND',
    });
    expect(tx.file_scan_evidence.create).not.toHaveBeenCalled();
  });

  it('answers FILE_NOT_FOUND when the object vanished inside the lock, scoped by its own tenant and school', async () => {
    const { service, tx } = build({ object: null });
    await expect(service.record(FID, dto)).rejects.toMatchObject({
      code: 'FILE.NOT_FOUND',
    });
    expect(tx.file_objects.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: FID, tenant_id: 't1', organization_id: 'o1' },
      }),
    );
  });

  it('holds NOT_QUARANTINED when the conditional transition loses to a concurrent change', async () => {
    const { service, tx } = build({ moved: 0 });
    await expect(service.record(FID, dto)).resolves.toEqual({
      file_id: FID,
      state: 'QUARANTINED',
      transitioned: false,
      reason: 'NOT_QUARANTINED',
    });
    expect(tx.file_objects.updateMany.mock.calls[0][0].where).toMatchObject({
      id: FID,
      tenant_id: 't1',
      organization_id: 'o1',
      state: 'QUARANTINED',
    });
  });

  it('transitions to USABLE under an approved policy and records the evidence first', async () => {
    const { service, tx } = build();
    await expect(service.record(FID, dto)).resolves.toMatchObject({
      state: 'USABLE',
      transitioned: true,
      reason: null,
    });
    expect(tx.file_scan_evidence.create).toHaveBeenCalledTimes(1);
  });

  it('holds with the decision reason for a non-quarantined object', async () => {
    const { service, tx } = build({ object: { id: FID, state: 'USABLE' } });
    await expect(service.record(FID, dto)).resolves.toMatchObject({
      transitioned: false,
      reason: 'NOT_QUARANTINED',
    });
    expect(tx.file_objects.updateMany).not.toHaveBeenCalled();
  });

  it('feeds prior outcomes under the same policy into the decision (duplicate CLEAN does not conclude twice)', async () => {
    const { service, tx } = build();
    tx.file_scan_evidence.findMany.mockResolvedValue([{ outcome: 'CLEAN' }]);
    await expect(service.record(FID, dto)).resolves.toMatchObject({
      transitioned: false,
      reason: 'DUPLICATE_RESULT',
    });
    expect(tx.file_scan_evidence.findMany.mock.calls[0][0].where).toMatchObject(
      {
        object_id: FID,
        tenant_id: 't1',
        organization_id: 'o1',
        policy_version: FILE_CONTENT_POLICY_VERSION,
      },
    );
    expect(tx.file_objects.updateMany).not.toHaveBeenCalled();
  });
});
