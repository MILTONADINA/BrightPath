import { Logger } from '@nestjs/common';
import {
  claimFileForScan,
  fetchLeadingBytes,
  inspectClaimedFile,
  isScanActionable,
  isScanClaimable,
  isScanExhausted,
  runFileScan,
  ScanDeps,
  ScanRecord,
  ScanUnavailableError,
  settleScan,
  verifyExactObject,
} from './file-scan.helper';
import {
  FILE_SCAN_INSPECT_BYTES,
  FILE_SCAN_MAX_ATTEMPTS,
  FILE_SCAN_STALE_MS,
  FileIngestState,
} from './file-ingest-state';
import { double } from '../../test/support/test-double';

// PENDING-MIGRATION-COVERAGE: file_records.ingest_state @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.object_etag @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_attempts @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_started_at @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scanned_at @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_policy_version @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.rejection_reason @ 20261018060000_file_ingest_lifecycle.sql

const NOW = new Date('2026-09-29T10:00:00.000Z');
const PDF = Uint8Array.from(Buffer.from('%PDF-1.7 rest of file', 'utf8'));

function record(over: Partial<ScanRecord> = {}): ScanRecord {
  return {
    id: 'file-1',
    tenant_id: 'tenant-1',
    path: 'tenant-1/chat_attachment/2026/obj.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(2048),
    object_etag: '"etag-1"',
    ingest_state: FileIngestState.QUARANTINED,
    scan_attempts: 0,
    scan_started_at: null,
    ...over,
  };
}

function stream(...chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  let i = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (i < chunks.length) controller.enqueue(chunks[i++]);
      else controller.close();
    },
  });
}

function deps(
  over: Partial<{
    list: jest.Mock;
    createSignedUrl: jest.Mock;
    remove: jest.Mock;
    fetchImpl: jest.Mock;
    updateMany: jest.Mock;
  }> = {},
) {
  const list =
    over.list ??
    jest.fn().mockResolvedValue({
      data: [{ name: 'obj.pdf', metadata: { eTag: '"etag-1"', size: 2048 } }],
      error: null,
    });
  const createSignedUrl =
    over.createSignedUrl ??
    jest
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'https://s/x' }, error: null });
  const remove = over.remove ?? jest.fn().mockResolvedValue({ error: null });
  const fetchImpl =
    over.fetchImpl ??
    jest.fn().mockResolvedValue({ status: 206, body: stream(PDF) });
  const updateMany =
    over.updateMany ?? jest.fn().mockResolvedValue({ count: 1 });
  const findFirst = jest.fn().mockResolvedValue({ ingest_state: 'usable' });
  const logger = { warn: jest.fn(), error: jest.fn(), log: jest.fn() };
  const d: ScanDeps = {
    prisma: { file_records: { updateMany, findFirst } } as never,
    client: { storage: { from: () => ({ list, createSignedUrl, remove }) } },
    bucket: 'uploads',
    logger: double<Logger>(logger),
    fetchImpl,
    now: () => NOW,
  };
  return {
    d,
    list,
    createSignedUrl,
    remove,
    fetchImpl,
    updateMany,
    findFirst,
    logger,
  };
}

describe('INV-STORAGE-004 scan helper [PENDING MIGRATION — NOT DEPLOYED: file_records.ingest_state]', () => {
  describe('isScanClaimable', () => {
    it('claims QUARANTINED rows and abandoned SCAN_PENDING claims only', () => {
      expect(isScanClaimable(record(), NOW)).toBe(true);
      expect(
        isScanClaimable(
          record({ ingest_state: FileIngestState.SCAN_PENDING }),
          NOW,
        ),
      ).toBe(true);
      const fresh = new Date(NOW.getTime() - FILE_SCAN_STALE_MS + 1000);
      expect(
        isScanClaimable(
          record({
            ingest_state: FileIngestState.SCAN_PENDING,
            scan_started_at: fresh,
          }),
          NOW,
        ),
      ).toBe(false);
      const stale = new Date(NOW.getTime() - FILE_SCAN_STALE_MS - 1000);
      expect(
        isScanClaimable(
          record({
            ingest_state: FileIngestState.SCAN_PENDING,
            scan_started_at: stale,
          }),
          NOW,
        ),
      ).toBe(true);
    });

    it('never claims a conclusive row or one past the attempt cap', () => {
      expect(
        isScanClaimable(record({ ingest_state: FileIngestState.USABLE }), NOW),
      ).toBe(false);
      expect(
        isScanClaimable(
          record({ ingest_state: FileIngestState.REJECTED }),
          NOW,
        ),
      ).toBe(false);
      expect(
        isScanClaimable(record({ scan_attempts: FILE_SCAN_MAX_ATTEMPTS }), NOW),
      ).toBe(false);
    });
  });

  describe('claimFileForScan', () => {
    it('claims atomically with tenant, liveness, cap and state predicates', async () => {
      const { d, updateMany } = deps();
      await expect(claimFileForScan(d.prisma, record(), NOW)).resolves.toBe(
        true,
      );
      expect(updateMany).toHaveBeenCalledWith({
        where: {
          id: 'file-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
          scan_attempts: { lt: FILE_SCAN_MAX_ATTEMPTS },
          OR: [
            { ingest_state: 'quarantined' },
            {
              ingest_state: 'scan_pending',
              OR: [
                { scan_started_at: null },
                {
                  scan_started_at: {
                    lt: new Date(NOW.getTime() - FILE_SCAN_STALE_MS),
                  },
                },
              ],
            },
          ],
        },
        data: {
          ingest_state: 'scan_pending',
          scan_started_at: NOW,
          scan_attempts: { increment: 1 },
        },
      });
    });

    it('reports a lost claim when no row transitioned', async () => {
      const { d } = deps({
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      });
      await expect(claimFileForScan(d.prisma, record(), NOW)).resolves.toBe(
        false,
      );
    });
  });

  describe('verifyExactObject', () => {
    it('matches only the confirmed eTag AND size', async () => {
      const { d } = deps();
      await expect(
        verifyExactObject(d.client, 'uploads', record()),
      ).resolves.toBe('match');
      await expect(
        verifyExactObject(d.client, 'uploads', record({ size_bytes: 2049 })),
      ).resolves.toBe('substituted');
      await expect(
        verifyExactObject(
          d.client,
          'uploads',
          record({ object_etag: '"other"' }),
        ),
      ).resolves.toBe('substituted');
      await expect(
        verifyExactObject(d.client, 'uploads', record({ object_etag: null })),
      ).resolves.toBe('unavailable');
    });

    it('distinguishes a missing object from an unavailable listing', async () => {
      const missing = deps({
        list: jest.fn().mockResolvedValue({ data: [], error: null }),
      });
      await expect(
        verifyExactObject(missing.d.client, 'uploads', record()),
      ).resolves.toBe('missing');
      const errored = deps({
        list: jest
          .fn()
          .mockResolvedValue({ data: null, error: { message: 'x' } }),
      });
      await expect(
        verifyExactObject(errored.d.client, 'uploads', record()),
      ).resolves.toBe('unavailable');
      const noMeta = deps({
        list: jest.fn().mockResolvedValue({
          data: [{ name: 'obj.pdf', metadata: null }],
          error: null,
        }),
      });
      await expect(
        verifyExactObject(noMeta.d.client, 'uploads', record()),
      ).resolves.toBe('substituted');
    });
  });

  describe('fetchLeadingBytes', () => {
    it('requests a bounded range through a server-minted capability and caps the read', async () => {
      const big = new Uint8Array(FILE_SCAN_INSPECT_BYTES + 500).fill(0x41);
      const { d, fetchImpl, createSignedUrl } = deps({
        fetchImpl: jest.fn().mockResolvedValue({
          status: 200,
          body: stream(big.subarray(0, 100), big.subarray(100)),
        }),
      });
      const bytes = await fetchLeadingBytes(
        d.client,
        'uploads',
        't/p',
        d.fetchImpl,
      );
      expect(bytes.length).toBe(FILE_SCAN_INSPECT_BYTES);
      expect(createSignedUrl).toHaveBeenCalledWith('t/p', 60);
      expect(fetchImpl.mock.calls[0][0]).toBe('https://s/x');
      expect(fetchImpl.mock.calls[0][1].headers).toEqual({
        Range: `bytes=0-${FILE_SCAN_INSPECT_BYTES - 1}`,
      });
      expect(fetchImpl.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    });

    it('returns a short object whole', async () => {
      const { d } = deps();
      const bytes = await fetchLeadingBytes(
        d.client,
        'uploads',
        't/p',
        d.fetchImpl,
      );
      expect(Buffer.from(bytes).toString('utf8')).toBe('%PDF-1.7 rest of file');
    });

    it('is inconclusive (never a verdict) when the capability, status, body or network fails', async () => {
      const noUrl = deps({
        createSignedUrl: jest
          .fn()
          .mockResolvedValue({ data: null, error: { message: 'x' } }),
      });
      await expect(
        fetchLeadingBytes(noUrl.d.client, 'uploads', 't/p', noUrl.d.fetchImpl),
      ).rejects.toBeInstanceOf(ScanUnavailableError);
      const status = deps({
        fetchImpl: jest.fn().mockResolvedValue({ status: 503, body: stream() }),
      });
      await expect(
        fetchLeadingBytes(
          status.d.client,
          'uploads',
          't/p',
          status.d.fetchImpl,
        ),
      ).rejects.toThrow(/status 503/);
      const noBody = deps({
        fetchImpl: jest.fn().mockResolvedValue({ status: 200, body: null }),
      });
      await expect(
        fetchLeadingBytes(
          noBody.d.client,
          'uploads',
          't/p',
          noBody.d.fetchImpl,
        ),
      ).rejects.toBeInstanceOf(ScanUnavailableError);
      const network = deps({
        fetchImpl: jest.fn().mockRejectedValue(new Error('ECONNRESET')),
      });
      await expect(
        fetchLeadingBytes(
          network.d.client,
          'uploads',
          't/p',
          network.d.fetchImpl,
        ),
      ).rejects.toThrow(/ECONNRESET/);
      const thrown = deps({ fetchImpl: jest.fn().mockRejectedValue('boom') });
      await expect(
        fetchLeadingBytes(
          thrown.d.client,
          'uploads',
          't/p',
          thrown.d.fetchImpl,
        ),
      ).rejects.toThrow(/boom/);
    });

    it('aborts the read on timeout', async () => {
      const { d } = deps({
        fetchImpl: jest.fn(
          (_url: string, init: { signal: AbortSignal }) =>
            new Promise((_resolve, reject) =>
              init.signal.addEventListener('abort', () =>
                reject(new Error('aborted')),
              ),
            ),
        ),
      });
      await expect(
        fetchLeadingBytes(d.client, 'uploads', 't/p', d.fetchImpl, 5),
      ).rejects.toThrow(/aborted/);
    });
  });

  describe('inspectClaimedFile', () => {
    it('promotes only a clean, exact object', async () => {
      const { d } = deps();
      await expect(inspectClaimedFile(d, record())).resolves.toEqual({
        kind: 'usable',
      });
    });

    it('rejects an unsafe path without touching storage', async () => {
      const { d, list } = deps();
      await expect(
        inspectClaimedFile(d, record({ path: 'other-tenant/x.pdf' })),
      ).resolves.toEqual({
        kind: 'rejected',
        reason: 'unsafe-path',
        bytesPresent: false,
      });
      expect(list).not.toHaveBeenCalled();
    });

    it('never promotes a substituted or missing object', async () => {
      const substituted = deps({
        list: jest.fn().mockResolvedValue({
          data: [{ name: 'obj.pdf', metadata: { eTag: '"new"', size: 2048 } }],
          error: null,
        }),
      });
      await expect(
        inspectClaimedFile(substituted.d, record()),
      ).resolves.toEqual({
        kind: 'rejected',
        reason: 'object-substituted',
        bytesPresent: true,
      });
      expect(substituted.fetchImpl).not.toHaveBeenCalled();
      const missing = deps({
        list: jest.fn().mockResolvedValue({ data: [], error: null }),
      });
      await expect(inspectClaimedFile(missing.d, record())).resolves.toEqual({
        kind: 'rejected',
        reason: 'object-missing',
        bytesPresent: false,
      });
    });

    it('is inconclusive when the listing or the read is unavailable', async () => {
      const listing = deps({
        list: jest
          .fn()
          .mockResolvedValue({ data: null, error: { message: 'x' } }),
      });
      await expect(inspectClaimedFile(listing.d, record())).resolves.toEqual({
        kind: 'unavailable',
        reason: 'storage-listing-unavailable',
      });
      const read = deps({
        fetchImpl: jest.fn().mockResolvedValue({ status: 500, body: stream() }),
      });
      await expect(inspectClaimedFile(read.d, record())).resolves.toEqual({
        kind: 'unavailable',
        reason: 'inspection read status 500',
      });
    });

    describe('legacy row without a recorded eTag (old writer)', () => {
      const legacy = () => record({ object_etag: null });
      const listing = (metadata: { eTag?: string; size?: number } | null) =>
        deps({
          list: jest.fn().mockResolvedValue({
            data: [{ name: 'obj.pdf', metadata }],
            error: null,
          }),
        });

      it('pins the current object and adopts its eTag when clean', async () => {
        const { d } = deps();
        await expect(inspectClaimedFile(d, legacy())).resolves.toEqual({
          kind: 'usable',
          adoptedEtag: '"etag-1"',
        });
      });

      it.each([
        ['no listing metadata', null],
        ['no eTag in the listing', { size: 2048 }],
        ['a different size', { eTag: '"e"', size: 4096 }],
      ])(
        'is inconclusive, never rejected or deleted, with %s',
        async (_name, metadata) => {
          const { d, fetchImpl } = listing(metadata);
          await expect(inspectClaimedFile(d, legacy())).resolves.toEqual({
            kind: 'unavailable',
            reason: 'storage-listing-unavailable',
          });
          expect(fetchImpl).not.toHaveBeenCalled();
          const settled = listing(metadata);
          await settleScan(settled.d, legacy(), {
            kind: 'unavailable',
            reason: 'storage-listing-unavailable',
          });
          expect(settled.remove).not.toHaveBeenCalled();
        },
      );
    });

    it('rejects content that fails sig-v1', async () => {
      const { d } = deps({
        fetchImpl: jest.fn().mockResolvedValue({
          status: 206,
          body: stream(Uint8Array.from(Buffer.from('<svg onload=x>'))),
        }),
      });
      await expect(inspectClaimedFile(d, record())).resolves.toEqual({
        kind: 'rejected',
        reason: 'script-bearing-content',
        bytesPresent: true,
      });
    });
  });

  describe('settleScan', () => {
    const claimed = {
      id: 'file-1',
      tenant_id: 'tenant-1',
      ingest_state: 'scan_pending',
    };

    it('releases an inconclusive attempt back to QUARANTINED, predicated on the claim', async () => {
      const { d, updateMany, logger } = deps();
      await expect(
        settleScan(d, record(), { kind: 'unavailable', reason: 'timeout' }),
      ).resolves.toBe(FileIngestState.QUARANTINED);
      expect(updateMany).toHaveBeenCalledWith({
        where: claimed,
        data: { ingest_state: 'quarantined' },
      });
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('timeout'),
      );
    });

    it('promotes to USABLE under the current policy version', async () => {
      const { d, updateMany } = deps();
      await expect(settleScan(d, record(), { kind: 'usable' })).resolves.toBe(
        FileIngestState.USABLE,
      );
      expect(updateMany).toHaveBeenCalledWith({
        where: claimed,
        data: {
          ingest_state: 'usable',
          scanned_at: NOW,
          scan_policy_version: 'sig-v1',
        },
      });
    });

    it('rejects and removes the bytes, observing the removal outcome', async () => {
      const { d, updateMany, remove } = deps();
      await expect(
        settleScan(d, record(), {
          kind: 'rejected',
          reason: 'signature-mismatch',
          bytesPresent: true,
        }),
      ).resolves.toBe(FileIngestState.REJECTED);
      expect(remove).toHaveBeenCalledWith([
        'tenant-1/chat_attachment/2026/obj.pdf',
      ]);
      expect(updateMany).toHaveBeenCalledWith({
        where: claimed,
        data: {
          ingest_state: 'rejected',
          scanned_at: NOW,
          scan_policy_version: 'sig-v1',
          rejection_reason: 'signature-mismatch',
        },
      });
    });

    it('records orphaned bytes when the removal is refused or throws (INV-STORAGE-001)', async () => {
      const refused = deps({
        remove: jest.fn().mockResolvedValue({ error: { message: 'denied' } }),
      });
      await settleScan(refused.d, record(), {
        kind: 'rejected',
        reason: 'unsupported-type',
        bytesPresent: true,
      });
      expect(refused.logger.error).toHaveBeenCalledWith(
        expect.stringContaining('ORPHANED REJECTED UPLOAD'),
      );
      expect(refused.updateMany.mock.calls[0][0].data.rejection_reason).toBe(
        'unsupported-type;bytes-orphaned',
      );
      const silent = deps({
        remove: jest.fn().mockResolvedValue({ error: {} }),
      });
      await settleScan(silent.d, record(), {
        kind: 'rejected',
        reason: 'unsupported-type',
        bytesPresent: true,
      });
      expect(silent.logger.error).toHaveBeenCalledWith(
        expect.stringContaining('no result'),
      );
      const thrown = deps({
        remove: jest.fn().mockRejectedValue(new Error('net')),
      });
      await settleScan(thrown.d, record(), {
        kind: 'rejected',
        reason: 'unsupported-type',
        bytesPresent: true,
      });
      expect(thrown.updateMany.mock.calls[0][0].data.rejection_reason).toBe(
        'unsupported-type;bytes-orphaned',
      );
    });

    it('does not call storage when no bytes exist for a rejected object', async () => {
      const { d, remove, updateMany } = deps();
      await settleScan(d, record(), {
        kind: 'rejected',
        reason: 'object-missing',
        bytesPresent: false,
      });
      expect(remove).not.toHaveBeenCalled();
      expect(updateMany.mock.calls[0][0].data.rejection_reason).toBe(
        'object-missing',
      );
    });

    it("reports the row's actual state, never the intended one, when the claim was lost", async () => {
      const lost = deps({
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      });
      await expect(
        settleScan(lost.d, record(), { kind: 'usable' }),
      ).resolves.toBe(
        FileIngestState.USABLE, // the mock row happens to be usable already
      );
      expect(lost.findFirst).toHaveBeenCalledWith({
        where: { id: 'file-1', tenant_id: 'tenant-1' },
        select: { ingest_state: true },
      });
      lost.findFirst.mockResolvedValueOnce({ ingest_state: 'quarantined' });
      await expect(
        settleScan(lost.d, record(), { kind: 'unavailable', reason: 'x' }),
      ).resolves.toBe(FileIngestState.QUARANTINED);
      lost.findFirst.mockResolvedValueOnce(null);
      await expect(
        settleScan(lost.d, record(), {
          kind: 'rejected',
          reason: 'object-missing',
          bytesPresent: false,
        }),
      ).resolves.toBe(FileIngestState.REJECTED);
      expect(lost.logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('lost its claim'),
      );
    });

    it('defaults the clock when none is injected', async () => {
      const { d, updateMany } = deps();
      delete (d as { now?: unknown }).now;
      await settleScan(d, record(), { kind: 'usable' });
      expect(updateMany.mock.calls[0][0].data.scanned_at).toBeInstanceOf(Date);
    });
  });

  describe('runFileScan', () => {
    it('returns the current state untouched when the row is not claimable', async () => {
      const { d, updateMany } = deps();
      await expect(
        runFileScan(d, record({ ingest_state: FileIngestState.REJECTED })),
      ).resolves.toBe(FileIngestState.REJECTED);
      expect(updateMany).not.toHaveBeenCalled();
    });

    it('yields to a concurrent claimant', async () => {
      const { d, fetchImpl } = deps({
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      });
      await expect(runFileScan(d, record())).resolves.toBe(
        FileIngestState.SCAN_PENDING,
      );
      expect(fetchImpl).not.toHaveBeenCalled();
    });

    it('runs claim → inspect → settle end to end', async () => {
      const { d, updateMany } = deps();
      await expect(runFileScan(d, record())).resolves.toBe(
        FileIngestState.USABLE,
      );
      expect(updateMany).toHaveBeenCalledTimes(2);
      expect(updateMany.mock.calls[1][0].data.ingest_state).toBe('usable');
    });

    it('uses the real clock when none is injected', async () => {
      const { d } = deps();
      delete (d as { now?: unknown }).now;
      await expect(runFileScan(d, record())).resolves.toBe(
        FileIngestState.USABLE,
      );
    });
  });
});

describe('settleExhaustedFile — rows that used every attempt', () => {
  const baseRecord = {
    id: 'f1',
    tenant_id: 't1',
    path: 't1/document/2026/x.pdf',
    mime_type: 'application/pdf',
    size_bytes: 10,
    object_etag: 'etag',
    ingest_state: 'quarantined',
    scan_attempts: 5,
    scan_started_at: null,
  };
  const build = (claimCount: number) => {
    const remove = jest.fn().mockResolvedValue({ error: null });
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: claimCount })
      .mockResolvedValue({ count: 1 });
    const deps = {
      prisma: { file_records: { updateMany, findFirst: jest.fn() } },
      client: { storage: { from: () => ({ remove }) } },
      bucket: 'uploads',
      logger: { warn: jest.fn(), error: jest.fn(), log: jest.fn() },
      fetchImpl: jest.fn(),
    };
    return { deps: deps as never, remove, updateMany };
  };

  it('is actionable and reported exhausted only at the cap', () => {
    const now = new Date();
    expect(isScanExhausted(baseRecord, now)).toBe(true);
    expect(isScanActionable(baseRecord, now)).toBe(true);
    expect(isScanExhausted({ ...baseRecord, scan_attempts: 4 }, now)).toBe(
      false,
    );
    expect(
      isScanExhausted({ ...baseRecord, ingest_state: 'usable' }, now),
    ).toBe(false);
  });

  it('rejects the row and removes the stored object', async () => {
    const { deps, remove, updateMany } = build(1);
    await expect(runFileScan(deps, baseRecord)).resolves.toBe('rejected');
    expect(remove).toHaveBeenCalledWith([baseRecord.path]);
    expect(updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ingest_state: 'rejected',
          rejection_reason: 'scan-attempts-exhausted',
        }),
      }),
    );
  });

  it('does nothing when another worker already took the claim', async () => {
    const { deps, remove } = build(0);
    await expect(runFileScan(deps, baseRecord)).resolves.toBe('scan_pending');
    expect(remove).not.toHaveBeenCalled();
  });
});
