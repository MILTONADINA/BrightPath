import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { attachLogbookEvidence, loadLearnerLogEntry } from './tvet-logbook-evidence.helper';

jest.mock('./tvet-attachments.helpers', () => ({
  isStudentOnlyCaller: jest.fn().mockReturnValue(true),
  assertAttachmentOwnedBySelf: jest.fn().mockResolvedValue(undefined),
}));

const ctx = { tenantId: 'tenant-1', userId: 'user-1', userRoles: ['student'] };

describe('logbook evidence', () => {
  it('404s a missing entry and refuses a superseded one', async () => {
    const prisma = { attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(loadLearnerLogEntry(prisma as never, ctx as never, 'entry-1')).rejects.toBeInstanceOf(NotFoundException);

    const entry = {
      id: 'entry-1',
      attachment_id: 'pl-1',
      entry_version: 2,
      superseding_entries: [{ id: 'next' }],
      industry_attachments: { students: { organization_id: 'org-1' } },
    };
    prisma.attachment_logbooks.findFirst.mockResolvedValue(entry);
    prisma.placement_log_evidence = { findFirst: jest.fn().mockResolvedValue(null) } as never;
    await expect(
      attachLogbookEvidence(prisma as never, {} as never, {
        entryId: 'entry-1',
        ctx: ctx as never,
        input: { intent_id: 'idem-test-1', entry_version: 2, purpose: 'photo', storage_path: 'p' } as never,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_ENTRY_SUPERSEDED });
  });

  it('refuses a caller who is not the learner', async () => {
    const helpers = jest.requireMock('./tvet-attachments.helpers') as { isStudentOnlyCaller: jest.Mock };
    helpers.isStudentOnlyCaller.mockReturnValueOnce(false);
    const prisma = {
      attachment_logbooks: { findFirst: jest.fn().mockResolvedValue({ id: 'entry-1', attachment_id: 'pl-1' }) },
    };
    await expect(loadLearnerLogEntry(prisma as never, ctx as never, 'entry-1')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
