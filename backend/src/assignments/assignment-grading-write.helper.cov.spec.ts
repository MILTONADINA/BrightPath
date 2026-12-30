import { ConflictException } from '@nestjs/common';
import { updateGradingState } from './assignment-grading-write.helper';

const snapshot = {
  id: 'sub-1',
  tenant_id: 'tenant-test-1',
  status: 'submitted',
  updated_at: new Date('2026-03-01T00:00:00.000Z'),
  submission_text: undefined,
  submission_notes: 'note',
};

describe('updateGradingState', () => {
  it('writes when the snapshot still matches and returns the saved row', async () => {
    const saved = { id: 'sub-1', status: 'graded' };
    const prisma = {
      assignment_submissions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(saved),
      },
    };
    await expect(
      updateGradingState(prisma as never, snapshot, { status: 'graded' }),
    ).resolves.toBe(saved);
    const where =
      prisma.assignment_submissions.updateMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: 'sub-1',
      tenant_id: 'tenant-test-1',
      status: 'submitted',
      submission_text: null,
      submission_notes: 'note',
    });
  });

  it('refuses a lost compare-and-set and a row that vanished', async () => {
    const prisma = {
      assignment_submissions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findFirst: jest.fn(),
      },
    };
    await expect(
      updateGradingState(prisma as never, snapshot, { status: 'graded' }),
    ).rejects.toBeInstanceOf(ConflictException);
    prisma.assignment_submissions.updateMany.mockResolvedValue({ count: 1 });
    prisma.assignment_submissions.findFirst.mockResolvedValue(null);
    await expect(
      updateGradingState(prisma as never, snapshot, { status: 'graded' }),
    ).rejects.toThrow('Submission no longer exists');
  });
});
