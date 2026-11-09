import { Test } from '@nestjs/testing';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { PrismaService } from '../prisma/prisma.service';

/*
 * CONC-042: a transfer create closes the open enrollment in the source class,
 * in the same transaction as the target placement. Moved from
 * academic-convergence-records.repro.spec.ts; assertions unchanged.
 */

const TENANT = 'tenant-1';

function buildPrisma() {
  const mockPrisma: Record<string, unknown> = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'registrar', organization_id: 'org-1' }]),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 's-1', organization_id: 'org-1' }),
    },
    classes: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'c-2',
        capacity: null,
        organization_id: 'org-1',
      }),
    },
    enrollment_history: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'eh-new' }),
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  mockPrisma.$transaction = jest.fn(async (fn: (c: unknown) => unknown) =>
    fn(mockPrisma),
  );
  return mockPrisma;
}

async function buildService(mockPrisma: Record<string, unknown>) {
  const module = await Test.createTestingModule({
    providers: [
      AcademicEnrollmentCreateService,
      { provide: PrismaService, useValue: mockPrisma },
    ],
  }).compile();
  return module.get(AcademicEnrollmentCreateService);
}

describe('enrollment transfer closes the source class (CONC-042)', () => {
  it('a transfer create closes the open enrollment in the source class', async () => {
    const mockPrisma = buildPrisma();
    const service = await buildService(mockPrisma);
    await service.create('u1', {
      student_id: 's-1',
      class_id: 'c-2',
      is_transfer: true,
      transfer_from_class_id: 'c-1',
    } as never);
    const updateMany = (
      mockPrisma.enrollment_history as { updateMany: jest.Mock }
    ).updateMany;
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          class_id: 'c-1',
          exited_at: null,
        }),
      }),
    );
  });

  it('positive control: the transfer still creates the target placement', async () => {
    const mockPrisma = buildPrisma();
    const service = await buildService(mockPrisma);
    const result = await service.create('u1', {
      student_id: 's-1',
      class_id: 'c-2',
      is_transfer: true,
      transfer_from_class_id: 'c-1',
    } as never);
    expect(result).toEqual({ id: 'eh-new' });
    const data = (mockPrisma.enrollment_history as { create: jest.Mock }).create
      .mock.calls[0][0].data;
    expect(data.class_id).toBe('c-2');
    expect(data.transfer_from_class_id).toBe('c-1');
  });

  it('the close touches only the source class and stamps the transfer instant', async () => {
    const mockPrisma = buildPrisma();
    const service = await buildService(mockPrisma);
    await service.create('u1', {
      student_id: 's-1',
      class_id: 'c-2',
      is_transfer: true,
      transfer_from_class_id: 'c-1',
      enrolled_at: '2026-02-01T08:00:00+02:00',
    } as never);
    const updateMany = (
      mockPrisma.enrollment_history as { updateMany: jest.Mock }
    ).updateMany;
    const call = updateMany.mock.calls[0][0];
    expect(call.where.class_id).toBe('c-1');
    expect(call.where.student_id).toBe('s-1');
    expect(call.data.exited_at).toEqual(new Date('2026-02-01T08:00:00+02:00'));
  });

  it('positive control: a same-class transfer does not close the target placement', async () => {
    const mockPrisma = buildPrisma();
    const service = await buildService(mockPrisma);
    await service.create('u1', {
      student_id: 's-1',
      class_id: 'c-2',
      transfer_from_class_id: 'c-2',
    } as never);
    const updateMany = (
      mockPrisma.enrollment_history as { updateMany: jest.Mock }
    ).updateMany;
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('positive control: a plain create closes no placement', async () => {
    const mockPrisma = buildPrisma();
    const service = await buildService(mockPrisma);
    await service.create('u1', { student_id: 's-1', class_id: 'c-2' } as never);
    const updateMany = (
      mockPrisma.enrollment_history as { updateMany: jest.Mock }
    ).updateMany;
    expect(updateMany).not.toHaveBeenCalled();
  });
});
