import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileCategory } from './dto';
import {
  bindFileToEntity,
  createWithBoundFile,
  FileBindingType,
  keyHasCanonicalRecord,
  requireAttachableOwnedFile,
  retireBoundEvidence,
} from './file-binding.helper';
import { FILE_SCAN_MAX_ATTEMPTS, FileIngestState } from './file-ingest-state';

/**
 * INV-STORAGE-006: a business attach names the caller's own upload by opaque
 * id; it must be USABLE (one bounded attempt allowed), bound to exactly one
 * resource through a locking conditional write, and retired with the row.
 */
describe('file-binding.helper', () => {
  const req = {
    fileId: 'file-1',
    tenantId: 'tenant-1',
    callerId: 'user-1',
    category: FileCategory.ASSIGNMENT,
  };
  const binding = {
    entityType: FileBindingType.ASSIGNMENT_SUBMISSION,
    entityId: 'submission-1',
  };

  function row(over: Record<string, unknown> = {}) {
    return {
      id: 'file-1',
      tenant_id: 'tenant-1',
      path: 'tenant-1/assignment/2026/abc.pdf',
      file_name: 'essay.pdf',
      mime_type: 'application/pdf',
      size_bytes: BigInt(20),
      object_etag: '"etag"',
      ingest_state: FileIngestState.USABLE,
      scan_attempts: 1,
      scan_started_at: null,
      ...over,
    };
  }

  function prismaWith(found: unknown) {
    return {
      file_records: {
        findFirst: jest.fn().mockResolvedValue(found),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
  }

  const scan = (state: FileIngestState = FileIngestState.USABLE) => ({
    reconcileFile: jest.fn().mockResolvedValue(state),
  });

  async function codeOf(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      expect(error).toBeInstanceOf(DomainException);
      return (error as DomainException).code;
    }
    throw new Error('expected a DomainException');
  }

  describe('requireAttachableOwnedFile', () => {
    it('looks up the caller-owned, tenant-owned, same-category, live upload', async () => {
      const prisma = prismaWith(row());
      const file = await requireAttachableOwnedFile(
        prisma as never,
        scan(),
        req,
      );
      expect(file).toEqual({
        id: 'file-1',
        path: 'tenant-1/assignment/2026/abc.pdf',
        file_name: 'essay.pdf',
        mime_type: 'application/pdf',
        size_bytes: BigInt(20),
      });
      expect(prisma.file_records.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'file-1',
            tenant_id: 'tenant-1',
            uploaded_by: 'user-1',
            category: FileCategory.ASSIGNMENT,
            deleted_at: null,
          },
        }),
      );
    });

    it("answers another user's, another tenant's or a deleted file as FILE.NOT_FOUND", async () => {
      const prisma = prismaWith(null);
      expect(
        await codeOf(requireAttachableOwnedFile(prisma as never, scan(), req)),
      ).toBe(ErrorCode.FILE_NOT_FOUND);
    });

    it('refuses an empty id, tenant or caller before any lookup', async () => {
      for (const bad of [
        { ...req, fileId: '' },
        { ...req, tenantId: '' },
        { ...req, callerId: '' },
      ]) {
        const prisma = prismaWith(row());
        expect(
          await codeOf(
            requireAttachableOwnedFile(prisma as never, scan(), bad),
          ),
        ).toBe(ErrorCode.FILE_NOT_FOUND);
        expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
      }
    });

    it('runs exactly one bounded inspection for a quarantined row and accepts a usable verdict', async () => {
      const prisma = prismaWith(
        row({ ingest_state: FileIngestState.QUARANTINED, scan_attempts: 0 }),
      );
      const inspector = scan(FileIngestState.USABLE);
      await expect(
        requireAttachableOwnedFile(prisma as never, inspector, req),
      ).resolves.toMatchObject({ id: 'file-1' });
      expect(inspector.reconcileFile).toHaveBeenCalledTimes(1);
      expect(inspector.reconcileFile).toHaveBeenCalledWith(
        'file-1',
        'tenant-1',
      );
    });

    it('refuses a usable row that has no object_etag (not produced by an inspection) with the pinned re-upload message', async () => {
      const inspector = scan();
      const error = await requireAttachableOwnedFile(
        prismaWith(row({ object_etag: null })) as never,
        inspector,
        req,
      ).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(ErrorCode.FILE_NOT_FOUND);
      expect((error as DomainException).message).toBe(
        'This file predates upload inspection; upload it again',
      );
      expect(inspector.reconcileFile).not.toHaveBeenCalled();
    });

    it('sends a legacy-preinspection scan_pending row to the scanner and never attaches it on a pending verdict', async () => {
      const inspector = scan(FileIngestState.SCAN_PENDING);
      const legacy = row({
        ingest_state: FileIngestState.SCAN_PENDING,
        object_etag: null,
        scan_attempts: 0,
        scan_policy_version: 'legacy-preinspection',
      });
      expect(
        await codeOf(
          requireAttachableOwnedFile(
            prismaWith(legacy) as never,
            inspector,
            req,
          ),
        ),
      ).toBe(ErrorCode.FILE_NOT_READY);
      expect(inspector.reconcileFile).toHaveBeenCalledTimes(1);
    });

    it('never inspects an already usable row', async () => {
      const inspector = scan();
      await requireAttachableOwnedFile(
        prismaWith(row()) as never,
        inspector,
        req,
      );
      expect(inspector.reconcileFile).not.toHaveBeenCalled();
    });

    it('answers an inconclusive inspection with the typed retryable FILE.NOT_READY', async () => {
      const prisma = prismaWith(
        row({ ingest_state: FileIngestState.QUARANTINED, scan_attempts: 0 }),
      );
      const error = await requireAttachableOwnedFile(
        prisma as never,
        scan(FileIngestState.QUARANTINED),
        req,
      ).catch((e: DomainException) => e);
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(ErrorCode.FILE_NOT_READY);
      expect((error as DomainException).getStatus()).toBe(409);
      expect((error as DomainException).details).toMatchObject({
        ingestState: FileIngestState.QUARANTINED,
        retryable: true,
      });
    });

    it('settles a row past the attempt cap (rejected) instead of answering not-ready forever', async () => {
      const inspector = scan(FileIngestState.REJECTED);
      const prisma = prismaWith(
        row({
          ingest_state: FileIngestState.QUARANTINED,
          scan_attempts: FILE_SCAN_MAX_ATTEMPTS,
        }),
      );
      expect(
        await codeOf(
          requireAttachableOwnedFile(prisma as never, inspector, req),
        ),
      ).toBe(ErrorCode.FILE_REJECTED);
      expect(inspector.reconcileFile).toHaveBeenCalledTimes(1);
    });

    it('answers a fresh scan_pending claim as not ready without a second attempt', async () => {
      const inspector = scan();
      const prisma = prismaWith(
        row({
          ingest_state: FileIngestState.SCAN_PENDING,
          scan_started_at: new Date(),
        }),
      );
      expect(
        await codeOf(
          requireAttachableOwnedFile(prisma as never, inspector, req),
        ),
      ).toBe(ErrorCode.FILE_NOT_READY);
      expect(inspector.reconcileFile).not.toHaveBeenCalled();
    });

    it('answers a rejected row (stored or by verdict) with the terminal FILE.REJECTED', async () => {
      expect(
        await codeOf(
          requireAttachableOwnedFile(
            prismaWith(
              row({ ingest_state: FileIngestState.REJECTED }),
            ) as never,
            scan(),
            req,
          ),
        ),
      ).toBe(ErrorCode.FILE_REJECTED);
      expect(
        await codeOf(
          requireAttachableOwnedFile(
            prismaWith(
              row({
                ingest_state: FileIngestState.QUARANTINED,
                scan_attempts: 0,
              }),
            ) as never,
            scan(FileIngestState.REJECTED),
            req,
          ),
        ),
      ).toBe(ErrorCode.FILE_REJECTED);
    });
  });

  describe('bindFileToEntity', () => {
    it('binds only the caller-owned USABLE live record that is unbound or already bound here', async () => {
      const tx = prismaWith(null);
      await bindFileToEntity(tx as never, req, binding);
      expect(tx.file_records.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'file-1',
          tenant_id: 'tenant-1',
          uploaded_by: 'user-1',
          category: FileCategory.ASSIGNMENT,
          deleted_at: null,
          ingest_state: FileIngestState.USABLE,
          object_etag: { not: null },
          OR: [
            { entity_id: null },
            {
              entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
              entity_id: 'submission-1',
            },
          ],
        },
        data: {
          entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
          entity_id: 'submission-1',
        },
      });
    });

    it('refuses with FILE.ALREADY_ATTACHED when the conditional write matches nothing', async () => {
      const tx = prismaWith(null);
      tx.file_records.updateMany.mockResolvedValue({ count: 0 });
      expect(await codeOf(bindFileToEntity(tx as never, req, binding))).toBe(
        ErrorCode.FILE_ALREADY_ATTACHED,
      );
    });
  });

  describe('retireBoundEvidence', () => {
    it("soft-deletes the record bound to this row, or its uploader's unbound one", async () => {
      const tx = prismaWith(null);
      const now = new Date('2026-10-07T00:00:00Z');
      await expect(
        retireBoundEvidence(
          tx as never,
          {
            tenantId: 'tenant-1',
            key: 'tenant-1/document/2026/x.pdf',
            binding,
            uploaderId: 'user-1',
          },
          now,
        ),
      ).resolves.toBe(true);
      expect(tx.file_records.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          path: 'tenant-1/document/2026/x.pdf',
          deleted_at: null,
          OR: [
            {
              entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
              entity_id: 'submission-1',
            },
            { entity_id: null, uploaded_by: 'user-1' },
          ],
        },
        data: { deleted_at: now },
      });
    });

    it('never admits an unbound record without a known uploader', async () => {
      const tx = prismaWith(null);
      await retireBoundEvidence(tx as never, {
        tenantId: 'tenant-1',
        key: 'tenant-1/k',
        binding,
      });
      const where = tx.file_records.updateMany.mock.calls[0][0].where;
      expect(where.OR).toEqual([
        {
          entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
          entity_id: 'submission-1',
        },
      ]);
    });

    it('reports false for no key or when nothing bound here was retired', async () => {
      const tx = prismaWith(null);
      await expect(
        retireBoundEvidence(tx as never, {
          tenantId: 'tenant-1',
          key: null,
          binding,
        }),
      ).resolves.toBe(false);
      expect(tx.file_records.updateMany).not.toHaveBeenCalled();
      tx.file_records.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        retireBoundEvidence(tx as never, {
          tenantId: 'tenant-1',
          key: 'tenant-1/k',
          binding,
        }),
      ).resolves.toBe(false);
    });
  });

  describe('createWithBoundFile', () => {
    function harness(bound: unknown) {
      const prisma: any = prismaWith(bound);
      prisma.file_records.findFirst
        .mockResolvedValueOnce(bound)
        .mockResolvedValue(row());
      prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) =>
        fn(prisma),
      );
      const create = jest.fn().mockResolvedValue({ id: 'material-new' });
      return { prisma, create };
    }
    const input = (
      create: jest.Mock,
      findReplay: (id: string) => Promise<{ id: string } | null>,
    ) => ({
      req,
      entityType: FileBindingType.COURSE_MATERIAL,
      findReplay,
      create,
    });

    it('replays a lost-response create onto the row the upload is bound to', async () => {
      const h = harness({ entity_id: 'material-1' });
      const findReplay = jest.fn().mockResolvedValue({ id: 'material-1' });
      await expect(
        createWithBoundFile(h.prisma, scan(), input(h.create, findReplay)),
      ).resolves.toEqual({ id: 'material-1' });
      expect(findReplay).toHaveBeenCalledWith('material-1');
      expect(h.create).not.toHaveBeenCalled();
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
    });

    it("refuses an upload bound to a row the caller's replay cannot see", async () => {
      const h = harness({ entity_id: 'material-other' });
      expect(
        await codeOf(
          createWithBoundFile(
            h.prisma,
            scan(),
            input(h.create, jest.fn().mockResolvedValue(null)),
          ),
        ),
      ).toBe(ErrorCode.FILE_ALREADY_ATTACHED);
      expect(h.create).not.toHaveBeenCalled();
    });

    it('creates the row and binds the usable upload in one transaction', async () => {
      const h = harness(null);
      await expect(
        createWithBoundFile(
          h.prisma,
          scan(),
          input(h.create, jest.fn().mockResolvedValue(null)),
        ),
      ).resolves.toEqual({ id: 'material-new' });
      expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(h.prisma.file_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            entity_type: FileBindingType.COURSE_MATERIAL,
            entity_id: 'material-new',
          },
        }),
      );
    });
  });

  describe('keyHasCanonicalRecord', () => {
    it('looks for any record, live or deleted, in the tenant', async () => {
      const prisma = prismaWith({ id: 'x' });
      await expect(
        keyHasCanonicalRecord(prisma as never, 'tenant-1', 'tenant-1/k'),
      ).resolves.toBe(true);
      expect(prisma.file_records.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', path: 'tenant-1/k' },
        select: { id: true },
      });
      await expect(
        keyHasCanonicalRecord(
          prismaWith(null) as never,
          'tenant-1',
          'tenant-1/k',
        ),
      ).resolves.toBe(false);
    });
  });
});
