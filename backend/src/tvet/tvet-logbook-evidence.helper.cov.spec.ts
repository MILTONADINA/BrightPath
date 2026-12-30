import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  attachLogbookEvidence,
  loadLearnerLogEntry,
} from './tvet-logbook-evidence.helper';

jest.mock('./tvet-attachments.helpers', () => ({
  isStudentOnlyCaller: jest.fn().mockReturnValue(true),
  assertAttachmentOwnedBySelf: jest.fn().mockResolvedValue(undefined),
}));

const ctx = { tenantId: 'tenant-1', userId: 'user-1', userRoles: ['student'] };

describe('logbook evidence', () => {
  it('404s a missing entry and refuses a superseded one', async () => {
    const prisma = {
      attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      loadLearnerLogEntry(prisma as never, ctx as never, 'entry-1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const entry = {
      id: 'entry-1',
      attachment_id: 'pl-1',
      entry_version: 2,
      superseding_entries: [{ id: 'next' }],
      industry_attachments: { students: { organization_id: 'org-1' } },
    };
    prisma.attachment_logbooks.findFirst.mockResolvedValue(entry);
    prisma.placement_log_evidence = {
      findFirst: jest.fn().mockResolvedValue(null),
    } as never;
    await expect(
      attachLogbookEvidence(prisma as never, {} as never, {
        entryId: 'entry-1',
        ctx: ctx as never,
        input: {
          intent_id: 'idem-test-1',
          entry_version: 2,
          purpose: 'photo',
          storage_path: 'p',
        } as never,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_ENTRY_SUPERSEDED });
  });

  it('refuses a caller who is not the learner', async () => {
    const helpers = jest.requireMock('./tvet-attachments.helpers') as {
      isStudentOnlyCaller: jest.Mock;
    };
    helpers.isStudentOnlyCaller.mockReturnValueOnce(false);
    const prisma = {
      attachment_logbooks: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'entry-1', attachment_id: 'pl-1' }),
      },
    };
    await expect(
      loadLearnerLogEntry(prisma as never, ctx as never, 'entry-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('logbook evidence attach path', () => {
  const entry = {
    id: 'entry-1',
    attachment_id: 'pl-1',
    entry_version: 2,
    superseding_entries: [],
    industry_attachments: { students: { organization_id: 'org-1' } },
  };
  const input = {
    intent_id: 'idem-test-1',
    entry_version: 2,
    purpose: 'photo',
    storage_path: 'uploads/p1',
  };
  const mk = () => {
    const evidence = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    };
    const prisma = {
      attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(entry) },
      placement_log_evidence: evidence,
      file_upload_intents: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ui-1' }),
      },
      $transaction: jest.fn(),
    };
    return {
      prisma,
      evidence,
      audit: { logAwait: jest.fn().mockResolvedValue(undefined) },
    };
  };
  const run = (m: ReturnType<typeof mk>, over: Record<string, unknown> = {}) =>
    attachLogbookEvidence(m.prisma as never, m.audit as never, {
      entryId: 'entry-1',
      ctx: ctx as never,
      input: { ...input, ...over } as never,
    });

  it('returns the stored item for a replayed intent', async () => {
    const m = mk();
    m.evidence.findFirst.mockResolvedValue({ id: 'ev-old' });
    await expect(run(m)).resolves.toEqual({ id: 'ev-old' });
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a stale entry version and reports the current one', async () => {
    const m = mk();
    await expect(run(m, { entry_version: 1 })).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
      details: { currentVersion: 2 },
    });
  });

  it('404s when no unexpired upload intent was issued to this learner', async () => {
    const m = mk();
    m.prisma.file_upload_intents.findFirst.mockResolvedValue(null);
    await expect(run(m)).rejects.toBeInstanceOf(NotFoundException);
    expect(
      m.prisma.file_upload_intents.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 'tenant-1',
      path: 'uploads/p1',
      requested_by: 'user-1',
    });
  });

  it('stores the item quarantined and audits it in the same transaction', async () => {
    const m = mk();
    const create = jest.fn().mockResolvedValue({ id: 'ev-new' });
    m.prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) =>
        fn({ placement_log_evidence: { create } }),
    );
    await expect(run(m)).resolves.toEqual({ id: 'ev-new' });
    expect(create.mock.calls[0][0].data).toMatchObject({
      scan_state: 'quarantined',
      organization_id: 'org-1',
      attached_by: 'user-1',
      entry_version: 2,
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'ev-new',
        changes: expect.objectContaining({ scan_state: 'quarantined' }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('returns the item a concurrent retry committed first, else rethrows', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(new Error('unique'));
    m.evidence.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'ev-prior' });
    await expect(run(m)).resolves.toEqual({ id: 'ev-prior' });
    const boom = new Error('db down');
    const m2 = mk();
    m2.prisma.$transaction.mockRejectedValue(boom);
    await expect(run(m2)).rejects.toBe(boom);
  });
});
