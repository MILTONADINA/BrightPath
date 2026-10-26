import { NotFoundException } from '@nestjs/common';
import { ParentsConsentsService } from './parents-consents.service';

describe('parent consent tenant and concurrency contract', () => {
  const tx = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    parental_consents: {
      updateMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
  };
  const prisma = {
    guardians: { findFirst: jest.fn() },
    parental_consents: {
      updateMany: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new ParentsConsentsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (work) => work(tx));
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });
    tx.parental_consents.updateMany.mockResolvedValue({ count: 0 });
    tx.parental_consents.create.mockResolvedValue({ id: 'consent-1' });
    tx.parental_consents.findFirst.mockResolvedValue({ id: 'consent-1' });
  });

  it('uses one atomic tenant-and-organization predicate for consent response', async () => {
    prisma.parental_consents.updateMany.mockResolvedValue({ count: 1 });
    prisma.parental_consents.findFirst.mockResolvedValue({
      id: 'consent-1',
      granted: true,
    });

    await service.respondToConsent('tenant-1', 'consent-1', 'approved', [
      'school-a',
    ]);

    const where = {
      id: 'consent-1',
      tenant_id: 'tenant-1',
      students: { organization_id: { in: ['school-a'] } },
    };
    expect(prisma.parental_consents.updateMany).toHaveBeenCalledWith({
      where,
      data: { granted: true, granted_at: expect.any(Date) },
    });
    expect(prisma.parental_consents.findFirst).toHaveBeenCalledWith({ where });
  });

  it('fails when the scoped atomic update matched no row', async () => {
    prisma.parental_consents.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.respondToConsent('tenant-1', 'foreign-consent', 'approved', [
        'school-a',
      ]),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.parental_consents.findFirst).not.toHaveBeenCalled();
  });

  it('takes the natural-key DB lock before deciding update or create', async () => {
    await service.grantConsent(
      'tenant-1',
      'parent-1',
      'student-1',
      'media_release',
      true,
      ['school-a'],
    );

    expect(prisma.guardians.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'parent-1',
        tenant_id: 'tenant-1',
        student_guardians: {
          some: {
            student_id: 'student-1',
            tenant_id: 'tenant-1',
            students: { organization_id: { in: ['school-a'] } },
          },
        },
      },
      select: { id: true },
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    const lockSql = tx.$executeRaw.mock.calls[0][0];
    expect(lockSql.strings.join(' ')).toContain('pg_advisory_xact_lock');
    expect(lockSql.values[0]).toContain(
      'parental-consent:["tenant-1","parent-1","student-1","media_release"]',
    );
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.parental_consents.updateMany.mock.invocationCallOrder[0],
    );
    expect(tx.parental_consents.create).toHaveBeenCalledTimes(1);
  });

  it('updates all existing duplicates and never creates a second row', async () => {
    tx.parental_consents.updateMany.mockResolvedValue({ count: 2 });
    await service.grantConsent(
      'tenant-1',
      'parent-1',
      'student-1',
      'media_release',
      false,
    );
    expect(tx.parental_consents.create).not.toHaveBeenCalled();
    expect(tx.parental_consents.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ granted: false, granted_at: null }),
      }),
    );
  });
});
