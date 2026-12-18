import { ErrorCode } from '../common/errors/error-codes';
import {
  preflightFileConfirmation,
  registerConfirmedFile,
} from './file-confirmation.helper';

/**
 * PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma delegate models the desired
 * post-migration contract; it does not prove confirmation works in production.
 */
describe('registerConfirmedFile', () => {
  const freshInput = {
    tenantId: 'tenant-file-claim',
    path: 'tenant-file-claim/document/2026/fresh-claim.pdf',
    requestedBy: '11111111-1111-4111-8111-111111111111',
    category: 'document' as const,
    resolvedMime: 'application/pdf',
    resolvedSize: 731,
    entityType: 'student',
    entityId: '22222222-2222-4222-8222-222222222222',
  };

  function harness(options?: {
    existing?: Record<string, unknown> | null;
    intent?: Record<string, unknown> | null;
    claimCount?: number;
  }) {
    const created = {
      id: 'file-created-preservation',
      deleted_at: null,
      uploaded_by: freshInput.requestedBy,
    };
    const tx = {
      file_records: {
        findFirst: jest.fn().mockResolvedValue(options?.existing ?? null),
        create: jest.fn().mockResolvedValue(created),
      },
      file_upload_intents: {
        findFirst: jest.fn().mockResolvedValue(
          options && 'intent' in options
            ? options.intent
            : {
                id: 'intent-non-vacuous',
                file_name: 'server-issued-name.pdf',
                category: 'document',
              },
        ),
        updateMany: jest
          .fn()
          .mockResolvedValue({ count: options?.claimCount ?? 1 }),
      },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    };
    return { prisma, tx, created };
  }

  it('rejects a tombstoned path instead of resurrecting administrator-deleted bytes', async () => {
    const tombstone = {
      id: 'deleted-record-regression',
      deleted_at: new Date('2026-08-01T00:00:00Z'),
      // The same uploader retained the path returned before an administrator
      // deleted it; matching ownership must never turn a tombstone into live.
      uploaded_by: freshInput.requestedBy,
    };
    const { prisma, tx } = harness({ existing: tombstone });

    await expect(
      registerConfirmedFile(prisma as never, freshInput),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(tombstone.id).toBe('deleted-record-regression');
    expect(tx.file_upload_intents.updateMany).not.toHaveBeenCalled();
    expect(tx.file_records.create).not.toHaveBeenCalled();
  });

  it('preflight rejects a tombstone before storage can be inspected', async () => {
    const tombstone = {
      id: 'deleted-preflight-regression',
      deleted_at: new Date('2026-08-02T00:00:00Z'),
      uploaded_by: freshInput.requestedBy,
    };
    const { tx } = harness({ existing: tombstone });

    await expect(
      preflightFileConfirmation(tx as never, freshInput),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(tx.file_upload_intents.findFirst).not.toHaveBeenCalled();
  });

  it('preserves idempotent re-confirmation for the original uploader', async () => {
    const live = {
      id: 'live-original-preservation',
      deleted_at: null,
      uploaded_by: freshInput.requestedBy,
    };
    const { prisma, tx } = harness({ existing: live });

    await expect(
      registerConfirmedFile(prisma as never, freshInput),
    ).resolves.toBe(live);
    expect(live.id).toBeTruthy();
    expect(tx.file_records.create).not.toHaveBeenCalled();
  });

  it('consumes a non-empty caller-bound intent and creates the first live row [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
    const { prisma, tx, created } = harness();

    await expect(
      registerConfirmedFile(prisma as never, freshInput),
    ).resolves.toBe(created);
    expect(created.id).toBeTruthy();
    expect(tx.file_upload_intents.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: freshInput.tenantId,
        path: freshInput.path,
        requested_by: freshInput.requestedBy,
        consumed_at: null,
      }),
    });
    // The consuming claim is itself tenant- and caller-bound (no RLS backstop).
    expect(tx.file_upload_intents.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: freshInput.tenantId,
        requested_by: freshInput.requestedBy,
        consumed_at: null,
      }),
      data: { consumed_at: expect.any(Date) },
    });
    expect(tx.file_records.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        file_name: 'server-issued-name.pdf',
        uploaded_by: freshInput.requestedBy,
        size_bytes: BigInt(731),
        // Feature 73 FR-008: confirmation quarantines only.
        lifecycle_state: 'QUARANTINED',
      }),
    });
  });

  it('rejects a path that was never issued to this caller [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
    const { prisma, tx } = harness({ intent: null });

    await expect(
      registerConfirmedFile(prisma as never, freshInput),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(tx.file_records.create).not.toHaveBeenCalled();
  });

  it('rejects a lost intent-consumption race [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
    const { prisma, tx } = harness({ claimCount: 0 });

    await expect(
      registerConfirmedFile(prisma as never, freshInput),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(tx.file_records.create).not.toHaveBeenCalled();
  });
});
