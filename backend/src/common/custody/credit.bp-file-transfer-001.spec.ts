import { ErrorCode } from '../errors/error-codes';
import { FileCategory } from '../../files/dto';
import { resolveIntentConfirmPath } from '../../files/files-intent-confirm.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertNoAuthorityBearingUrl,
  scanForAuthorityBearingUrls,
} from '../../storage/storage-transfer.helper';
import {
  FileCustodyState as S,
  decidePurge,
  resumeFrom,
  transitionFile,
  isServable,
} from './file-custody-state';
import {
  acknowledgeRange,
  checkTransferRequest,
  decideCapabilityReacquisition,
  decideTransferAnomaly,
  eligibleToRequestConfirmation,
  toPersistableCheckpoint,
  type TransferBinding,
} from './file-transfer-checkpoint.helper';

/** Credited proofs for BP-FILE-TRANSFER-001 (one title per row). */
const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';
const SCHOOL = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const PATH = `${TENANT}/document/2026/55555555-5555-4555-8555-555555555555.pdf`;

const binding: TransferBinding = {
  authority: {
    principalId: USER,
    relationshipId: 'rel-1',
    tenantId: TENANT,
    schoolId: SCHOOL,
    purpose: 'DOC_UPLOAD',
    objectKey: 'obj-1',
    objectVersion: 'v1',
    profileGeneration: 1,
  },
  operation: 'UPLOAD',
  expectedBytes: 1000,
};
const ckpt = (offset: number) => {
  const v = toPersistableCheckpoint({
    reservationRef: 'resv_abcdefgh',
    acknowledgedOffset: offset,
    totalBytes: 1000,
  });
  if (!v.ok) throw new Error('fixture');
  return v.checkpoint;
};
const req = (over: Record<string, unknown> = {}) => ({
  principalId: USER,
  tenantId: TENANT,
  schoolId: SCHOOL,
  purpose: 'DOC_UPLOAD',
  objectKey: 'obj-1',
  operation: 'UPLOAD' as const,
  offset: 200,
  length: 100,
  ...over,
});

function intentDb(rows: { id: string; requested_by: string }[]) {
  const findFirst = jest.fn(
    async ({ where }: { where: { id: string; requested_by: string } }) =>
      rows.find(
        (r) => r.id === where.id && r.requested_by === where.requested_by,
      )
        ? { id: INTENT, path: PATH, organization_id: SCHOOL }
        : null,
  );
  return {
    findFirst,
    prisma: {
      file_upload_intents: { findFirst },
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'teacher', organization_id: SCHOOL },
        ]),
      },
    } as unknown as PrismaService,
  };
}

describe('BP-FILE-TRANSFER-001 file transfer credited rows', () => {
  it('BP-FILE-TRANSFER-001 FR-012 NOT_PROVEN (server-side evidence only): the server reservation selects the path, a client path is refused and no signed URL is retained', async () => {
    const { prisma, findFirst } = intentDb([
      { id: INTENT, requested_by: USER },
    ]);
    const input = {
      tenantId: TENANT,
      userId: USER,
      intentId: INTENT,
      category: FileCategory.DOCUMENT,
    };
    await expect(
      resolveIntentConfirmPath(prisma, input),
    ).resolves.toMatchObject({ path: PATH });
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      requested_by: USER,
    });
    await expect(
      resolveIntentConfirmPath(prisma, {
        ...input,
        clientPath: `${TENANT}/other.pdf`,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.STORAGE_TRANSFER_CLIENT_PATH_REFUSED,
    });
    const signed =
      'https://x.supabase.co/storage/v1/object/sign/b/f.pdf?token=a1b2c3';
    expect(scanForAuthorityBearingUrls({ file: { name: 'f.pdf' } })).toEqual({
      clean: true,
    });
    expect(scanForAuthorityBearingUrls({ file: { href: signed } })).not.toEqual(
      { clean: true },
    );
    expect(() =>
      assertNoAuthorityBearingUrl({ href: signed }, 'CLIENT_QUEUE'),
    ).toThrow();
  });

  it('BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN (server-side evidence only): swaps and range mismatch are refused without widening access and reacquisition re-checks current authority', async () => {
    expect(checkTransferRequest(binding, ckpt(200), req())).toEqual([]);
    expect(
      checkTransferRequest(binding, ckpt(200), req({ objectKey: 'obj-2' })),
    ).toContain('OBJECT_SWAPPED');
    expect(
      checkTransferRequest(binding, ckpt(200), req({ principalId: 'someone' })),
    ).toContain('CALLER_SWAPPED');
    expect(
      checkTransferRequest(binding, ckpt(200), req({ schoolId: 'sch-2' })),
    ).toContain('SCOPE_SWAPPED');
    expect(
      checkTransferRequest(binding, ckpt(200), req({ offset: 500 })),
    ).toContain('RANGE_MISMATCH');
    expect(
      checkTransferRequest(binding, ckpt(200), req({ operation: 'LIST' })),
    ).toContain('OPERATION_NOT_BOUND');
    for (const a of [
      'OBJECT_SWAPPED',
      'CAPABILITY_REPLAYED',
      'CAPABILITY_EXPIRED',
      'PROCESS_RESTARTED',
    ] as const) {
      expect(decideTransferAnomaly(a, ckpt(200))).toMatchObject({
        accessWidened: false,
        confirmationImplied: false,
        discardCapability: true,
      });
    }
    expect(
      decideTransferAnomaly('PROVIDER_OBJECT_LOST', ckpt(200)).persist
        ?.acknowledgedOffset,
    ).toBe(0);
    expect(
      toPersistableCheckpoint({
        reservationRef: 'https://x/y?token=1',
        acknowledgedOffset: 0,
        totalBytes: 5,
      }),
    ).toEqual({
      ok: false,
      reason: 'NOT_OPAQUE_REFERENCE',
    });
    const revoked = await decideCapabilityReacquisition(
      binding,
      ckpt(200),
      'resv_abcdefgh',
      200,
      async () => null,
    );
    expect(revoked).toEqual({ reacquire: false, reason: 'REVOKED' });
    const ok = await decideCapabilityReacquisition(
      binding,
      ckpt(200),
      'resv_abcdefgh',
      150,
      async () => binding.authority,
    );
    expect(ok).toMatchObject({ reacquire: true, resumeOffset: 150 });
  });

  it('BP-FILE-TRANSFER-001 FR-014: confirmed bytes land in quarantine only, shortcuts are refused and resumability needs an acknowledged offset', () => {
    expect(transitionFile(S.RESERVED, 'SCAN_PASSED')).toEqual({
      ok: false,
      reason: 'ILLEGAL_TRANSITION',
    });
    expect(transitionFile(S.QUARANTINED, 'ATTACHMENT_AUTHORIZED')).toEqual({
      ok: false,
      reason: 'ILLEGAL_TRANSITION',
    });
    expect(transitionFile(S.CONFIRMED, 'ENTER_QUARANTINE')).toEqual({
      ok: true,
      state: S.QUARANTINED,
    });
    expect(transitionFile(S.QUARANTINED, 'SCAN_FAILED')).toEqual({
      ok: true,
      state: S.REJECTED,
    });
    expect(transitionFile(S.REJECTED, 'SCAN_PASSED').ok).toBe(false);
    expect(isServable(S.REJECTED) || isServable(S.QUARANTINED)).toBe(false);
    expect(
      acknowledgeRange(ckpt(0), {
        offset: 0,
        length: 400,
        serverAcknowledged: false,
      }),
    ).toEqual({ ok: false, anomaly: 'RANGE_MISMATCH' });
    const acked = acknowledgeRange(ckpt(0), {
      offset: 0,
      length: 1000,
      serverAcknowledged: true,
    });
    expect(acked.ok && acked.checkpoint.acknowledgedOffset).toBe(1000);
    expect(
      eligibleToRequestConfirmation(ckpt(1000), binding, {
        sizeBytes: 1000,
        digestMatches: false,
      }),
    ).toBe(false);
    expect(
      eligibleToRequestConfirmation(ckpt(1000), binding, {
        sizeBytes: 1000,
        digestMatches: true,
      }),
    ).toBe(true);
    expect(
      resumeFrom(
        { reservationRef: 'r', acknowledgedOffset: 300, totalBytes: 1000 },
        null,
      ),
    ).toEqual({ resumable: false, offset: 0 });
  });

  it('BP-FILE-TRANSFER-001 FR-015: abandoned reservations clean up and a hold, a reference or a swapped object denies the purge', () => {
    expect(transitionFile(S.RESERVED, 'RESERVATION_ABANDONED')).toEqual({
      ok: true,
      state: S.CLEANUP,
    });
    const ctx = {
      state: S.CLEANUP,
      activeReferenceCount: 0,
      legalHold: false,
      expectedObjectKey: 'k',
      expectedObjectVersion: 'v1',
      currentObjectKey: 'k',
      currentObjectVersion: 'v1',
    };
    expect(decidePurge(ctx)).toEqual({ purge: true });
    expect(
      decidePurge({ ...ctx, legalHold: true, activeReferenceCount: 2 }),
    ).toEqual({ purge: false, reason: 'LEGAL_HOLD' });
    expect(decidePurge({ ...ctx, activeReferenceCount: 1 })).toEqual({
      purge: false,
      reason: 'ACTIVE_REFERENCES',
    });
    expect(decidePurge({ ...ctx, currentObjectKey: 'other' })).toEqual({
      purge: false,
      reason: 'OBJECT_CHANGED',
    });
  });

  it('BP-FILE-TRANSFER-001 US-26.6 NOT_PROVEN (server-side evidence only): an upload walks reserve, confirm, quarantine, scan, attach in order and a listing call is never bound', () => {
    let s: S = S.RESERVED;
    for (const e of [
      'BYTES_CONFIRMED',
      'ENTER_QUARANTINE',
      'SCAN_PASSED',
      'ATTACHMENT_AUTHORIZED',
    ] as const) {
      const r = transitionFile(s, e);
      expect(r.ok).toBe(true);
      if (r.ok) s = r.state;
    }
    expect(s).toBe(S.ATTACHED);
    expect(
      checkTransferRequest(
        binding,
        ckpt(0),
        req({ operation: 'LIST', offset: 0 }),
      ),
    ).toContain('OPERATION_NOT_BOUND');
    expect(
      checkTransferRequest(
        binding,
        ckpt(0),
        req({ objectKey: 'obj-x', offset: 0 }),
      ),
    ).toContain('OBJECT_SWAPPED');
  });
});
