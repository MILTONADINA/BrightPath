import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ResultMappingService } from './result-mapping.service';

jest.mock('./grading-scale-intervals.helper', () => ({
  bandForInput: jest.fn(() => ({ label: 'A', points: '4' })),
}));

describe('ResultMappingService', () => {
  const scales = { currentVersion: jest.fn() };
  const audit = { logAwait: jest.fn() };

  it('conflicts when an intent belongs to another grade and lists mappings', async () => {
    const prisma = {
      result_mappings: {
        findFirst: jest.fn().mockResolvedValue({ grade_id: 'other' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'map-1' }]),
      },
    };
    const service = new ResultMappingService(
      prisma as never,
      audit as never,
      scales as never,
    );
    await expect(
      service.mapResult('tenant-1', 'actor-1', 'grade-1', {
        intent_id: 'idem-test-1',
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(service.listMappings('tenant-1', 'grade-1')).resolves.toEqual([
      { id: 'map-1' },
    ]);
    expect(prisma.result_mappings.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-1', grade_id: 'grade-1' },
        take: 100,
      }),
    );
  });

  it('refuses an unverified grade and a stale scale, then maps a unique race', async () => {
    const grade = {
      marks_obtained: new Prisma.Decimal('8'),
      max_marks: new Prisma.Decimal('10'),
      verified_at: null,
    };
    const prisma = {
      result_mappings: { findFirst: jest.fn().mockResolvedValue(null) },
      grades: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(),
    };
    const service = new ResultMappingService(
      prisma as never,
      audit as never,
      scales as never,
    );
    await expect(
      service.mapResult('tenant-1', 'actor-1', 'grade-1', {
        intent_id: 'idem-test-1',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.grades.findFirst.mockResolvedValue(grade);
    await expect(
      service.mapResult('tenant-1', 'actor-1', 'grade-1', {
        intent_id: 'idem-test-1',
      } as never),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    prisma.grades.findFirst.mockResolvedValue({
      ...grade,
      verified_at: new Date(),
    });
    scales.currentVersion.mockResolvedValue({ id: 'scale-2', spec: {} });
    await expect(
      service.mapResult('tenant-1', 'actor-1', 'grade-1', {
        intent_id: 'idem-test-1',
        expected_scale_version_id: 'scale-1',
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
    scales.currentVersion.mockResolvedValue({
      id: 'scale-2',
      spec: { rounding: null },
    });
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 't',
      }),
    );
    await expect(
      service.mapResult('tenant-1', 'actor-1', 'grade-1', {
        intent_id: 'idem-test-1',
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
