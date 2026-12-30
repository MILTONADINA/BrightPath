jest.mock('./tvet-logbook-evidence.helper', () => ({
  loadLearnerLogEntry: jest.fn(),
}));

import { ErrorCode } from '../common/errors/error-codes';
import { loadLearnerLogEntry } from './tvet-logbook-evidence.helper';
import { correctLogbookEntry } from './tvet-logbook-correct.helper';

const CTX = { tenantId: 'ten-1', userId: 'learner-1' } as never;
const INPUT = {
  intent_id: 'intent-1',
  entry_version: 2,
  entry_date: '2026-02-03',
  activities_description: 'welded',
  skills_learned: 'mig',
  hours_worked: 6,
  week_number: 4,
} as never;
const entry = (over: Record<string, unknown> = {}) => ({
  attachment_id: 'att-1',
  entry_version: 2,
  superseding_entries: [],
  ...over,
});

function build() {
  const tx = {
    attachment_logbooks: {
      create: jest.fn().mockResolvedValue({ id: 'new-1' }),
    },
  };
  const prisma = {
    attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { tx, prisma, audit };
}

describe('correctLogbookEntry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (loadLearnerLogEntry as jest.Mock).mockResolvedValue(entry());
  });

  it('appends a tenant-scoped superseding entry and audits it in the same transaction', async () => {
    const { tx, prisma, audit } = build();
    const row = await correctLogbookEntry(prisma as never, audit as never, {
      entryId: 'e1',
      ctx: CTX,
      input: INPUT,
    });
    expect(row).toEqual({ id: 'new-1' });
    expect(tx.attachment_logbooks.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 'ten-1',
        attachment_id: 'att-1',
        supersedes_id: 'e1',
        correction_intent_id: 'intent-1',
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'ten-1',
        resourceId: 'new-1',
        resourceType: 'attachment_logbook_correction',
      }),
      { tx },
    );
  });

  it('returns the stored successor for a retried intent and refuses a different second correction', async () => {
    const { prisma, audit } = build();
    (loadLearnerLogEntry as jest.Mock).mockResolvedValue(
      entry({ superseding_entries: [{ id: 's' }] }),
    );
    prisma.attachment_logbooks.findFirst.mockResolvedValue({
      id: 's',
      correction_intent_id: 'intent-1',
    });
    await expect(
      correctLogbookEntry(prisma as never, audit as never, {
        entryId: 'e1',
        ctx: CTX,
        input: INPUT,
      }),
    ).resolves.toEqual({
      id: 's',
      correction_intent_id: 'intent-1',
    });
    prisma.attachment_logbooks.findFirst.mockResolvedValue({
      id: 's',
      correction_intent_id: 'other',
    });
    await expect(
      correctLogbookEntry(prisma as never, audit as never, {
        entryId: 'e1',
        ctx: CTX,
        input: INPUT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_ENTRY_SUPERSEDED,
    });
  });

  it('refuses a stale entry version', async () => {
    const { prisma, audit } = build();
    (loadLearnerLogEntry as jest.Mock).mockResolvedValue(
      entry({ entry_version: 5 }),
    );
    await expect(
      correctLogbookEntry(prisma as never, audit as never, {
        entryId: 'e1',
        ctx: CTX,
        input: INPUT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('after a lost race, converges on the same-intent winner, refuses a different winner, else rethrows', async () => {
    const boom = new Error('unique violation');
    const { prisma, audit } = build();
    prisma.$transaction.mockRejectedValue(boom);
    prisma.attachment_logbooks.findFirst.mockResolvedValue({
      id: 'w',
      correction_intent_id: 'intent-1',
    });
    await expect(
      correctLogbookEntry(prisma as never, audit as never, {
        entryId: 'e1',
        ctx: CTX,
        input: INPUT,
      }),
    ).resolves.toEqual({
      id: 'w',
      correction_intent_id: 'intent-1',
    });
    expect(prisma.attachment_logbooks.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1', supersedes_id: 'e1' },
    });
    prisma.attachment_logbooks.findFirst.mockResolvedValue({
      id: 'w',
      correction_intent_id: 'other',
    });
    await expect(
      correctLogbookEntry(prisma as never, audit as never, {
        entryId: 'e1',
        ctx: CTX,
        input: INPUT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_ENTRY_SUPERSEDED,
    });
    prisma.attachment_logbooks.findFirst.mockResolvedValue(null);
    await expect(
      correctLogbookEntry(prisma as never, audit as never, {
        entryId: 'e1',
        ctx: CTX,
        input: INPUT,
      }),
    ).rejects.toBe(boom);
  });
});
