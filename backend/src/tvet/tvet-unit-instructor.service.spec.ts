import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TvetUnitInstructorService } from './tvet-unit-instructor.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetUnitInstructorService', () => {
  let service: TvetUnitInstructorService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      competency_units: { findFirst: jest.fn() },
      staff: { findFirst: jest.fn() },
      tvet_unit_instructor_assignments: {
        findFirst: jest.fn(),
        findFirstOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      // The service wraps find-existing + create in a $transaction. The mock
      // runs the callback synchronously against the same model mocks.
      $transaction: jest.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetUnitInstructorService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TvetUnitInstructorService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.competency_units.findFirst.mockResolvedValue({
      id: 'unit1',
      programs: { organization_id: 'org-a' },
    });
    prisma.staff.findFirst.mockResolvedValue({
      id: 'inst1',
      organization_id: 'org-a',
    });
  });

  afterEach(() => jest.clearAllMocks());

  const dto = { unitId: 'unit1', instructorId: 'inst1' };

  it('creates a new active assignment', async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);
    prisma.tvet_unit_instructor_assignments.create.mockResolvedValue({
      id: 'a1',
    });

    const result = await service.assign(dto, 'u1');

    expect(prisma.tvet_unit_instructor_assignments.create).toHaveBeenCalledWith(
      {
        data: {
          tenant_id: 't1',
          competency_unit_id: 'unit1',
          instructor_id: 'inst1',
          is_active: true,
        },
      },
    );
    expect(result).toEqual({ id: 'a1' });
  });

  it('reactivates an inactive assignment instead of duplicating', async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
      id: 'a1',
      is_active: false,
    });
    prisma.tvet_unit_instructor_assignments.update.mockResolvedValue({
      id: 'a1',
      is_active: true,
    });

    await service.assign(dto, 'u1');

    expect(prisma.tvet_unit_instructor_assignments.update).toHaveBeenCalledWith(
      {
        where: { id: 'a1', tenant_id: 't1' },
        data: expect.objectContaining({ is_active: true }),
      },
    );
    expect(
      prisma.tvet_unit_instructor_assignments.create,
    ).not.toHaveBeenCalled();
  });

  it('is idempotent: returns the existing active assignment', async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
      id: 'a1',
      is_active: true,
    });
    prisma.tvet_unit_instructor_assignments.findUniqueOrThrow.mockResolvedValue(
      {
        id: 'a1',
      },
    );

    await service.assign(dto, 'u1');

    expect(
      prisma.tvet_unit_instructor_assignments.create,
    ).not.toHaveBeenCalled();
    expect(
      prisma.tvet_unit_instructor_assignments.update,
    ).not.toHaveBeenCalled();
  });

  it.each([
    ['reactivates', false],
    ['returns', true],
  ])(
    'never %s another tenant assignment with the same id (INV-TENANCY-001)',
    async (_verb, isActive) => {
      const store = scopedRowStore('tvet_unit_instructor_assignments', [
        { id: 'a1', tenant_id: 't2', is_active: isActive },
      ]);
      prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        is_active: isActive,
      });
      prisma.tvet_unit_instructor_assignments.update.mockImplementation(
        store.update,
      );
      prisma.tvet_unit_instructor_assignments.findUniqueOrThrow.mockImplementation(
        store.findUniqueOrThrow,
      );

      await expect(service.assign(dto, 'u1')).rejects.toMatchObject({
        code: 'P2025',
      });
      expect(store.rows[0]).toEqual({
        id: 'a1',
        tenant_id: 't2',
        is_active: isActive,
      });
    },
  );

  it('maps a P2002 race on create to the existing row (owner-gated index)', async () => {
    // The findFirst inside the transaction sees no row, but a concurrent assign
    // already inserted, so the unique index rejects this create with P2002. The
    // service must re-read and return the winning row, not throw a raw 500.
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);
    prisma.tvet_unit_instructor_assignments.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    prisma.tvet_unit_instructor_assignments.findFirstOrThrow.mockResolvedValue({
      id: 'a1',
    });

    const result = await service.assign(dto, 'u1');

    expect(result).toEqual({ id: 'a1' });
    expect(
      prisma.tvet_unit_instructor_assignments.findFirstOrThrow,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        competency_unit_id: 'unit1',
        instructor_id: 'inst1',
      },
    });
  });

  it('rethrows non-P2002 create errors unchanged', async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);
    const boom = new Error('db down');
    prisma.tvet_unit_instructor_assignments.create.mockRejectedValue(boom);

    await expect(service.assign(dto, 'u1')).rejects.toBe(boom);
    expect(
      prisma.tvet_unit_instructor_assignments.findFirstOrThrow,
    ).not.toHaveBeenCalled();
  });

  it('throws 404 when the unit is not in the caller tenant', async () => {
    prisma.competency_units.findFirst.mockResolvedValue(null);
    await expect(service.assign(dto, 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws 404 when the instructor is not in the caller tenant', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    await expect(service.assign(dto, 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects pairing a school-A unit with a school-B instructor', async () => {
    prisma.staff.findFirst.mockResolvedValue({
      id: 'inst1',
      organization_id: 'org-b',
    });

    await expect(
      service.assign(dto, 'u1', {
        organizationScope: {
          tenantWide: false,
          organizationIds: ['org-a', 'org-b'],
        },
      }),
    ).rejects.toThrow(/same organization/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a caller with no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.assign(dto, 'u1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.competency_units.findFirst).not.toHaveBeenCalled();
  });
});
