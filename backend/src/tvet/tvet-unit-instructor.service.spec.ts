import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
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
        create: jest.fn(),
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetUnitInstructorService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TvetUnitInstructorService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.competency_units.findFirst.mockResolvedValue({ id: 'unit1' });
    prisma.staff.findFirst.mockResolvedValue({ id: 'inst1' });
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
        where: { id: 'a1' },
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

  it('rejects a caller with no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.assign(dto, 'u1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.competency_units.findFirst).not.toHaveBeenCalled();
  });
});
