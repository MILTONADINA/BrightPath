import { NotFoundException } from '@nestjs/common';
import { createAssignmentFileLocked } from './assignment-file-create.helper';

const args = {
  tenantId: 'tenant-1',
  assignmentId: '11111111-1111-4111-8111-111111111111',
  userId: 'user-1',
  fileName: 'a.pdf',
  filePath: 'tenant-1/assignments/a/a.pdf',
  fileSize: 3,
  mimeType: 'application/pdf',
};

function fakePrisma(lockedRows: Array<{ id: string }>) {
  const calls: string[] = [];
  const tx = {
    $queryRaw: jest.fn((query: { sql?: string; strings?: string[] }) => {
      calls.push(`lock:${(query.strings ?? [query.sql]).join('?')}`);
      return Promise.resolve(lockedRows);
    }),
    assignment_files: {
      create: jest.fn(() => {
        calls.push('create');
        return Promise.resolve({ id: 'f1' });
      }),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  return { prisma, tx, calls };
}

describe('createAssignmentFileLocked (INV-CONC-001 orphan guard)', () => {
  it('locks the tenant-predicated parent FOR UPDATE before inserting, in one transaction', async () => {
    const { prisma, tx, calls } = fakePrisma([{ id: args.assignmentId }]);
    await createAssignmentFileLocked(prisma as never, args);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(calls[0]).toMatch(/FOR UPDATE/);
    expect(calls[0]).toMatch(/tenant_id/);
    expect(calls[0]).toMatch(/lms_assignments/);
    expect(calls[1]).toBe('create');
    expect(tx.assignment_files.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          assignment_id: args.assignmentId,
        }),
      }),
    );
  });

  it('404s without inserting when the parent was deleted first', async () => {
    const { prisma, tx } = fakePrisma([]);
    await expect(
      createAssignmentFileLocked(prisma as never, args),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.assignment_files.create).not.toHaveBeenCalled();
  });
});
