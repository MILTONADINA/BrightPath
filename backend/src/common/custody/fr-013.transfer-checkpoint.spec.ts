import {
  TransferAnomaly,
  TransferBinding,
  TransferCheckpoint,
  TransferRequest,
  acknowledgeRange,
  checkTransferRequest,
  decideCapabilityReacquisition,
  decideTransferAnomaly,
  eligibleToRequestConfirmation,
  toPersistableCheckpoint,
} from './file-transfer-checkpoint.helper';
import { FileAuthorityBinding } from './file-proxy-revalidation.policy';

const authority: FileAuthorityBinding = Object.freeze({
  principalId: 'principal-a',
  relationshipId: 'rel-a',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
  purpose: 'ASSIGNMENT_SUBMISSION',
  objectKey: 'obj-1',
  objectVersion: 'v1',
  profileGeneration: 3,
});
const binding: TransferBinding = {
  authority,
  operation: 'UPLOAD',
  expectedBytes: 300,
};
const REF = 'resv_0123456789';
const cp = (offset: number): TransferCheckpoint => ({
  reservationRef: REF,
  acknowledgedOffset: offset,
  totalBytes: 300,
});
const req = (over: Partial<TransferRequest> = {}): TransferRequest => ({
  principalId: 'principal-a',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
  purpose: 'ASSIGNMENT_SUBMISSION',
  objectKey: 'obj-1',
  operation: 'UPLOAD',
  offset: 100,
  length: 100,
  ...over,
});

describe('FR-013 only a non-authorizing checkpoint persists', () => {
  it('drops every non-allowlisted field (url, token, path)', () => {
    const v = toPersistableCheckpoint({
      reservationRef: REF,
      acknowledgedOffset: 100,
      totalBytes: 300,
      url: 'https://x.supabase.co/storage/v1/object/upload/sign/b/p?token=abc',
      token: ['eyJhbGci', 'Oi.eyJzd', 'WIiOi.c2', 'ln'].join(''),
      path: 'tenant-a/obj-1',
    } as never);
    expect(v).toEqual({
      ok: true,
      checkpoint: {
        reservationRef: REF,
        acknowledgedOffset: 100,
        totalBytes: 300,
      },
    });
    if (v.ok) expect(Object.isFrozen(v.checkpoint)).toBe(true);
  });

  it.each([
    'https://host/obj?token=abc',
    'tenant-a/obj-1',
    'eyJhbGciOi.eyJzdWIiOi.c2ln',
    'short',
    '',
    42,
  ])('refuses a non-opaque reference %p', (ref) => {
    expect(
      toPersistableCheckpoint({
        reservationRef: ref,
        acknowledgedOffset: 0,
        totalBytes: 1,
      }),
    ).toEqual({
      ok: false,
      reason: 'NOT_OPAQUE_REFERENCE',
    });
  });

  it('refuses an offset outside the object', () => {
    expect(
      toPersistableCheckpoint({
        reservationRef: REF,
        acknowledgedOffset: 301,
        totalBytes: 300,
      }).ok,
    ).toBe(false);
    expect(
      toPersistableCheckpoint({
        reservationRef: REF,
        acknowledgedOffset: -1,
        totalBytes: 300,
      }).ok,
    ).toBe(false);
    expect(
      toPersistableCheckpoint({
        reservationRef: REF,
        acknowledgedOffset: 1.5,
        totalBytes: 300,
      }).ok,
    ).toBe(false);
  });
});

describe('FR-013 swaps and mismatches are detected', () => {
  it('accepts the exact bound continuation', () => {
    expect(checkTransferRequest(binding, cp(100), req())).toEqual([]);
  });

  it.each<[Partial<TransferRequest>, TransferAnomaly]>([
    [{ objectKey: 'obj-2' }, 'OBJECT_SWAPPED'],
    [{ principalId: 'principal-b' }, 'CALLER_SWAPPED'],
    [{ tenantId: 'tenant-b' }, 'SCOPE_SWAPPED'],
    [{ schoolId: 'school-2' }, 'SCOPE_SWAPPED'],
    [{ purpose: 'EXPORT' }, 'PURPOSE_CHANGED'],
    [{ operation: 'LIST' }, 'OPERATION_NOT_BOUND'],
    [{ offset: 250, length: 100 }, 'BYTE_MISMATCH'],
    [{ length: 0 }, 'BYTE_MISMATCH'],
    [{ offset: 50 }, 'RANGE_MISMATCH'],
  ])('%p -> %s', (over, anomaly) => {
    expect(checkTransferRequest(binding, cp(100), req(over))).toContain(
      anomaly,
    );
  });
});

describe('FR-013 no anomaly widens access or implies confirmation', () => {
  const all: TransferAnomaly[] = [
    'OBJECT_SWAPPED',
    'CALLER_SWAPPED',
    'SCOPE_SWAPPED',
    'PURPOSE_CHANGED',
    'OPERATION_NOT_BOUND',
    'BYTE_MISMATCH',
    'RANGE_MISMATCH',
    'INTERRUPTED',
    'PROCESS_RESTARTED',
    'CAPABILITY_REPLAYED',
    'CAPABILITY_EXPIRED',
    'PROVIDER_OBJECT_LOST',
  ];

  it.each(all)('%s', (anomaly) => {
    const o = decideTransferAnomaly(anomaly, cp(100));
    expect(o.accessWidened).toBe(false);
    expect(o.confirmationImplied).toBe(false);
    expect(o.discardCapability).toBe(true);
    // The persisted state never advances and stays non-authorizing.
    expect(Object.keys(o.persist ?? {}).sort()).toEqual([
      'acknowledgedOffset',
      'reservationRef',
      'totalBytes',
    ]);
    expect(o.persist!.acknowledgedOffset).toBeLessThanOrEqual(100);
  });

  it('swaps deny; interruption and restart reacquire; provider loss restarts from zero', () => {
    expect(decideTransferAnomaly('SCOPE_SWAPPED', cp(100)).next).toBe('DENY');
    expect(decideTransferAnomaly('INTERRUPTED', cp(100))).toMatchObject({
      refuseRequest: false,
      next: 'REACQUIRE_UNDER_CURRENT_AUTHORITY',
    });
    expect(
      decideTransferAnomaly('CAPABILITY_REPLAYED', cp(100)).refuseRequest,
    ).toBe(true);
    expect(
      decideTransferAnomaly('PROVIDER_OBJECT_LOST', cp(100)),
    ).toMatchObject({
      persist: { acknowledgedOffset: 0 },
      next: 'RESTART_FROM_ZERO_UNDER_CURRENT_AUTHORITY',
    });
  });

  it('advances only on a server acknowledgement of the next contiguous range', () => {
    expect(
      acknowledgeRange(cp(100), {
        offset: 100,
        length: 100,
        serverAcknowledged: false,
      }),
    ).toEqual({
      ok: false,
      anomaly: 'RANGE_MISMATCH',
    });
    expect(
      acknowledgeRange(cp(100), {
        offset: 150,
        length: 50,
        serverAcknowledged: true,
      }).ok,
    ).toBe(false);
    expect(
      acknowledgeRange(cp(100), {
        offset: 100,
        length: 100,
        serverAcknowledged: true,
      }),
    ).toEqual({
      ok: true,
      checkpoint: cp(200),
    });
  });

  it('a complete checkpoint is only eligibility to request confirmation, gated on server size and digest', () => {
    expect(
      eligibleToRequestConfirmation(cp(300), binding, {
        sizeBytes: 300,
        digestMatches: true,
      }),
    ).toBe(true);
    expect(
      eligibleToRequestConfirmation(cp(300), binding, {
        sizeBytes: 299,
        digestMatches: true,
      }),
    ).toBe(false);
    expect(
      eligibleToRequestConfirmation(cp(300), binding, {
        sizeBytes: 300,
        digestMatches: null,
      }),
    ).toBe(false);
    expect(
      eligibleToRequestConfirmation(cp(200), binding, {
        sizeBytes: 300,
        digestMatches: true,
      }),
    ).toBe(false);
  });
});

describe('FR-013 reacquisition obeys BP-FILE-CAPABILITY-CUSTODY-001', () => {
  it('requires current authority on every dimension', async () => {
    expect(
      await decideCapabilityReacquisition(
        binding,
        cp(100),
        REF,
        100,
        async () => null,
      ),
    ).toEqual({
      reacquire: false,
      reason: 'REVOKED',
    });
    expect(
      await decideCapabilityReacquisition(
        binding,
        cp(100),
        REF,
        100,
        async () => ({ ...authority, schoolId: 'school-2' }),
      ),
    ).toEqual({ reacquire: false, reason: 'MISMATCH' });
    expect(
      await decideCapabilityReacquisition(
        binding,
        cp(100),
        REF,
        100,
        async () => {
          throw new Error('down');
        },
      ),
    ).toEqual({ reacquire: false, reason: 'AUTHORITY_UNAVAILABLE' });
  });

  it('refuses a checkpoint bound to another reservation', async () => {
    expect(
      await decideCapabilityReacquisition(
        binding,
        cp(100),
        'resv_other_99999',
        100,
        async () => authority,
      ),
    ).toEqual({
      reacquire: false,
      reason: 'CHECKPOINT_NOT_BOUND',
    });
  });

  it('resumes from the lower of checkpoint and server acknowledgement after a restart', async () => {
    expect(
      await decideCapabilityReacquisition(
        binding,
        cp(200),
        REF,
        150,
        async () => authority,
      ),
    ).toEqual({
      reacquire: true,
      resumeOffset: 150,
      checkpoint: cp(150),
    });
    expect(
      await decideCapabilityReacquisition(
        binding,
        cp(200),
        REF,
        null,
        async () => authority,
      ),
    ).toMatchObject({
      reacquire: true,
      resumeOffset: 0,
    });
  });
});
