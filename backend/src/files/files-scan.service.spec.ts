import { Test } from '@nestjs/testing';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { FILE_SCAN_FETCH, FilesScanService } from './files-scan.service';
import { FILE_SCAN_SWEEP_BATCH } from './file-ingest-state';

// PENDING-MIGRATION-COVERAGE: file_records.ingest_state @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_attempts @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_started_at @ 20261018060000_file_ingest_lifecycle.sql

const PDF = Uint8Array.from(Buffer.from('%PDF-1.7 body', 'utf8'));
const stream = (bytes: Uint8Array) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(bytes);
      c.close();
    },
  });

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'file-1',
    tenant_id: 'tenant-1',
    path: 'tenant-1/chat_attachment/2026/obj.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(13),
    object_etag: '"e1"',
    ingest_state: 'quarantined',
    scan_attempts: 0,
    scan_started_at: null,
    ...over,
  };
}

describe('FilesScanService [PENDING MIGRATION — NOT DEPLOYED: file_records.ingest_state]', () => {
  const prisma = {
    file_records: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const list = jest.fn().mockResolvedValue({
    data: [{ name: 'obj.pdf', metadata: { eTag: '"e1"', size: 13 } }],
    error: null,
  });
  const createSignedUrl = jest
    .fn()
    .mockResolvedValue({ data: { signedUrl: 'https://s/x' }, error: null });
  const remove = jest.fn().mockResolvedValue({ error: null });
  const supabase = {
    getClient: () => ({
      storage: { from: () => ({ list, createSignedUrl, remove }) },
    }),
  };
  const fetchImpl = jest.fn();

  async function build(withFetch = true) {
    const module = await Test.createTestingModule({
      providers: [
        FilesScanService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
        ...(withFetch
          ? [{ provide: FILE_SCAN_FETCH, useValue: fetchImpl }]
          : []),
      ],
    }).compile();
    return module.get(FilesScanService);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.file_records.updateMany.mockResolvedValue({ count: 1 });
    fetchImpl.mockResolvedValue({ status: 206, body: stream(PDF) });
  });

  describe('reconcileFile', () => {
    it('runs one attempt for a quarantined row the caller already proved a relationship to', async () => {
      prisma.file_records.findFirst.mockResolvedValue(row());
      const service = await build();
      await expect(service.reconcileFile('file-1', 'tenant-1')).resolves.toBe(
        'usable',
      );
      expect(prisma.file_records.findFirst).toHaveBeenCalledWith({
        where: { id: 'file-1', tenant_id: 'tenant-1', deleted_at: null },
        select: expect.objectContaining({
          object_etag: true,
          scan_attempts: true,
        }),
      });
      expect(prisma.file_records.updateMany).toHaveBeenCalledTimes(2);
    });

    it('treats a vanished row as not usable', async () => {
      prisma.file_records.findFirst.mockResolvedValue(null);
      const service = await build();
      await expect(service.reconcileFile('file-9', 'tenant-1')).resolves.toBe(
        'rejected',
      );
      expect(prisma.file_records.updateMany).not.toHaveBeenCalled();
    });

    it('fails closed with a 503 naming the migration when the columns are absent', async () => {
      prisma.file_records.findFirst.mockRejectedValue(
        Object.assign(new Error('column does not exist'), { code: 'P2022' }),
      );
      const service = await build();
      await expect(
        service.reconcileFile('file-1', 'tenant-1'),
      ).rejects.toBeInstanceOf(PendingMigrationException);
    });

    it('reads bytes through the platform fetch when no reader is injected', async () => {
      prisma.file_records.findFirst.mockResolvedValue(row());
      const globalFetch = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue({ status: 206, body: stream(PDF) } as never);
      try {
        const service = await build(false);
        await expect(service.reconcileFile('file-1', 'tenant-1')).resolves.toBe(
          'usable',
        );
        expect(globalFetch).toHaveBeenCalledWith(
          'https://s/x',
          expect.objectContaining({ headers: expect.any(Object) }),
        );
      } finally {
        globalFetch.mockRestore();
      }
    });
  });

  describe('sweep', () => {
    it('selects a bounded, oldest-first queue of rows still awaiting an outcome', async () => {
      prisma.file_records.findMany.mockResolvedValue([]);
      const service = await build();
      await expect(service.sweep()).resolves.toEqual({
        scanned: 0,
        usable: 0,
        rejected: 0,
        inconclusive: 0,
      });
      const args = prisma.file_records.findMany.mock.calls[0][0];
      expect(args.take).toBe(FILE_SCAN_SWEEP_BATCH);
      expect(args.orderBy).toEqual({ created_at: 'asc' });
      expect(args.where.deleted_at).toBeNull();
      // Rows at the attempt cap stay in the queue so they can be settled.
      expect(args.where.scan_attempts).toBeUndefined();
      expect(args.where.OR[0]).toEqual({ ingest_state: 'quarantined' });
      expect(args.where.OR[1].ingest_state).toBe('scan_pending');
      expect(args.where.OR[1].OR[0]).toEqual({ scan_started_at: null });
      expect(args.where.OR[1].OR[1].scan_started_at.lt).toBeInstanceOf(Date);
    });

    it('tallies usable, rejected and inconclusive outcomes', async () => {
      prisma.file_records.findMany.mockResolvedValue([
        row({ id: 'clean' }),
        row({ id: 'bad', mime_type: 'image/png' }),
        row({ id: 'flaky' }),
      ]);
      fetchImpl
        .mockResolvedValueOnce({ status: 206, body: stream(PDF) })
        .mockResolvedValueOnce({ status: 206, body: stream(PDF) })
        .mockRejectedValueOnce(new Error('timeout'));
      const service = await build();
      await expect(service.sweep(3)).resolves.toEqual({
        scanned: 3,
        usable: 1,
        rejected: 1,
        inconclusive: 1,
      });
      expect(remove).toHaveBeenCalledTimes(1);
    });
  });
});
