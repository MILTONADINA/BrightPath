import { NotFoundException } from '@nestjs/common';
import { applyParentConsentBatch } from './parents-consent-batch.helper';

describe('applyParentConsentBatch', () => {
  const guardianFindFirst = jest.fn();
  const lock = jest.fn();
  const queryRaw = jest.fn();
  const updateMany = jest.fn();
  const create = jest.fn();
  const consentFindFirst = jest.fn();
  const tx = {
    guardians: { findFirst: guardianFindFirst },
    $executeRaw: lock,
    $queryRaw: queryRaw,
    parental_consents: { updateMany, create, findFirst: consentFindFirst },
  };
  const transaction = jest.fn((callback: (client: typeof tx) => unknown) =>
    callback(tx),
  );
  const prisma = { $transaction: transaction } as never;

  beforeEach(() => {
    jest.clearAllMocks();
    lock.mockResolvedValue(1);
  });

  it('validates every linked student before performing any consent write', async () => {
    guardianFindFirst
      .mockResolvedValueOnce({ id: 'guardian-1' })
      .mockResolvedValueOnce(null);

    await expect(
      applyParentConsentBatch(prisma, 'tenant-a', 'parent-a', [
        { studentId: 'student-a', consentType: 'medical', granted: true },
        { studentId: 'student-b', consentType: 'photo', granted: false },
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(lock).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('locks and persists the whole decision set inside one transaction', async () => {
    guardianFindFirst.mockResolvedValue({ id: 'guardian-1' });
    updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    create.mockResolvedValue({ id: 'created-consent' });
    consentFindFirst
      .mockResolvedValueOnce({ id: 'medical', granted: true })
      .mockResolvedValueOnce({ id: 'photo', granted: false });

    const result = await applyParentConsentBatch(
      prisma,
      'tenant-a',
      'parent-a',
      [
        { studentId: 'student-a', consentType: 'photo', granted: false },
        { studentId: 'student-a', consentType: 'medical', granted: true },
      ],
      ['school-a'],
    );

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(guardianFindFirst).toHaveBeenCalledTimes(1);
    expect(guardianFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: 'parent-a',
          tenant_id: 'tenant-a',
          student_guardians: {
            some: expect.objectContaining({
              student_id: 'student-a',
              students: { organization_id: { in: ['school-a'] } },
            }),
          },
        }),
      }),
    );
    expect(lock).toHaveBeenCalledTimes(2);
    // INV-CONC-037: the void lock must never be issued through $queryRaw.
    expect(queryRaw).not.toHaveBeenCalled();
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledTimes(1);
    expect(result).toEqual([
      { id: 'medical', granted: true },
      { id: 'photo', granted: false },
    ]);
  });
});
