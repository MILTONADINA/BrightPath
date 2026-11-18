import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { syncPlacementLogEntry } from './tvet-logbook-sync-write.helper';
import {
  loadLearnerSyncPlacement,
  placementLogSyncDigest,
  syncContentOf,
} from './tvet-logbook-sync.helper';
import { assertLogbookActivityOpen } from './tvet-logbook-activity-guard.helper';
import { assertOfflineOriginAccepted } from './tvet-logbook-sync-offline.helper';

jest.mock('./tvet-logbook-sync.helper', () => ({
  ...jest.requireActual('./tvet-logbook-sync.helper'),
  loadLearnerSyncPlacement: jest.fn(),
}));
jest.mock('./tvet-logbook-activity-guard.helper', () => ({
  ...jest.requireActual('./tvet-logbook-activity-guard.helper'),
  assertLogbookActivityOpen: jest.fn(),
}));
jest.mock('./tvet-logbook-sync-offline.helper', () => ({
  assertOfflineOriginAccepted: jest.fn(),
}));

const codeOf = (e: unknown) =>
  ((e as DomainException).getResponse() as { code?: string }).code;
const ctx = { tenantId: 't1', userId: 'learner-1', userRoles: ['student'] };
const INPUT = {
  client_entry_id: 'ce-1',
  device_id: 'dev-1',
  device_seq: 5,
  intent_id: 'i1',
  origin: 'online',
  entry_date: '2026-11-02',
  activities_description: 'welding',
};
const DIGEST = placementLogSyncDigest(syncContentOf(INPUT as never));
const stored = (over: object = {}) => ({
  client_entry_id: 'ce-1',
  device_id: 'dev-1',
  device_seq: BigInt(5),
  origin: 'online',
  content_digest: DIGEST,
  logbook_id: 'lb-1',
  entry_version: 1,
  server_received_at: new Date('2026-11-02T09:00:00Z'),
  client_authored_at: null,
  ...over,
});

function makePrisma() {
  const prisma = {
    placement_log_sync_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'rec-1',
        server_received_at: new Date('2026-11-02T09:00:00Z'),
        ...data,
      })),
    },
    attachment_logbooks: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'lb-new', entry_version: 1 }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma;
}
const run = (
  prisma: ReturnType<typeof makePrisma>,
  input: Record<string, unknown> = INPUT,
) =>
  syncPlacementLogEntry(
    {
      prisma: prisma as never,
      audit: { logAwait: jest.fn() } as never,
      grants: {} as never,
      bounds: {} as never,
    },
    { attachmentId: 'pl-1', ctx: ctx as never, input: input as never },
  );

beforeEach(() => {
  jest.clearAllMocks();
  (loadLearnerSyncPlacement as jest.Mock).mockResolvedValue({
    id: 'pl-1',
    organizationId: 'org-1',
  });
});

describe('syncPlacementLogEntry', () => {
  it('replays a same-intent submit as a duplicate of the current entry', async () => {
    const prisma = makePrisma();
    prisma.placement_log_sync_records.findFirst.mockResolvedValueOnce(stored());
    prisma.attachment_logbooks.findFirst.mockResolvedValueOnce({
      entry_version: 3,
      superseding_entries: [{ id: 'x' }],
    });
    const out = await run(prisma);
    expect(out).toMatchObject({
      outcome: 'duplicate',
      current_entry_version: 3,
      superseded: true,
    });
    expect(prisma.placement_log_sync_records.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'org-1',
        placement_id: 'pl-1',
        author_id: 'learner-1',
        intent_id: 'i1',
      },
    });
    expect(prisma.attachment_logbooks.create).not.toHaveBeenCalled();
    expect(assertLogbookActivityOpen).not.toHaveBeenCalled();
  });

  it('refuses a same-intent submit with a different entry identity', async () => {
    const prisma = makePrisma();
    prisma.placement_log_sync_records.findFirst.mockResolvedValueOnce(
      stored({ client_entry_id: 'other' }),
    );
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
  });

  it('reports a divergent identity without writing', async () => {
    const prisma = makePrisma();
    prisma.placement_log_sync_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored({ content_digest: 'different' }));
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_SYNC_DIVERGENT,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a device sequence not after the last acknowledged one', async () => {
    const prisma = makePrisma();
    prisma.placement_log_sync_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ device_seq: BigInt(5) });
    const err = await run(prisma).catch((e: unknown) => e);
    expect(codeOf(err)).toBe(ErrorCode.PLACEMENT_SYNC_OUT_OF_ORDER);
    expect(assertOfflineOriginAccepted).toHaveBeenCalled();
  });

  it('refuses attachment intake before any write', async () => {
    const prisma = makePrisma();
    expect(
      codeOf(
        await run(prisma, { ...INPUT, attachment_refs: ['f'] }).catch(
          (e: unknown) => e,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ATTACHMENT_INTAKE_DISABLED);
  });

  it('creates the entry and sync record, keeping the authored time', async () => {
    const prisma = makePrisma();
    const out = await run(prisma, {
      ...INPUT,
      client_authored_at: '2026-11-02T08:00:00Z',
    });
    expect(out.outcome).toBe('created');
    const data = prisma.placement_log_sync_records.create.mock.calls[0][0].data;
    expect(data.client_authored_at).toEqual(new Date('2026-11-02T08:00:00Z'));
    expect(data.device_seq).toBe(BigInt(5));
    await run(prisma);
    expect(
      prisma.placement_log_sync_records.create.mock.calls[1][0].data
        .client_authored_at,
    ).toBeNull();
  });

  describe('after a write race', () => {
    const racing = () => {
      const prisma = makePrisma();
      prisma.attachment_logbooks.create.mockRejectedValue(new Error('race'));
      // intent, identity, last seq: all clear before the write
      prisma.placement_log_sync_records.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      return prisma;
    };

    it('returns the committed identity as a duplicate', async () => {
      const prisma = racing();
      prisma.placement_log_sync_records.findFirst.mockResolvedValueOnce(
        stored(),
      );
      await expect(run(prisma)).resolves.toMatchObject({
        outcome: 'duplicate',
      });
    });

    it('refuses a reused intent with another identity', async () => {
      const prisma = racing();
      prisma.placement_log_sync_records.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(stored({ client_entry_id: 'x' }));
      await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
    });

    it('reports a raced device sequence as out of order', async () => {
      const prisma = racing();
      prisma.placement_log_sync_records.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ device_seq: BigInt(9) });
      expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
        ErrorCode.PLACEMENT_SYNC_OUT_OF_ORDER,
      );
    });

    it('rethrows when nothing explains the failure', async () => {
      const prisma = racing();
      prisma.placement_log_sync_records.findFirst.mockResolvedValue(null);
      await expect(run(prisma)).rejects.toThrow('race');
    });
  });
});
