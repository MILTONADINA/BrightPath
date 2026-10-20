import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ProgramEnrollmentsService', () => {
  let service: ProgramEnrollmentsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    student_program_enrollments: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProgramEnrollmentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(ProgramEnrollmentsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('lists enrollments scoped to the caller tenant in the dropdown shape', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    const rows = [
      {
        id: 'enr-1',
        registration_number: 'REG-001',
        students: {
          organization_id: 'school-a',
          profiles: { full_name: 'Ada Lovelace' },
        },
        programs: {
          organization_id: 'school-a',
          program_name: 'MSc Computer Science',
        },
      },
    ];
    mockPrisma.student_program_enrollments.findMany.mockResolvedValue(rows);

    const result = await service.findAll('user-1');

    expect(result).toEqual([
      {
        id: 'enr-1',
        registration_number: 'REG-001',
        students: { profiles: { full_name: 'Ada Lovelace' } },
        programs: { program_name: 'MSc Computer Science' },
      },
    ]);
    const arg =
      mockPrisma.student_program_enrollments.findMany.mock.calls[0][0];
    // The retained program-enrollment history must not make a soft-deleted
    // student selectable for a brand-new research project.
    expect(arg.where).toEqual({
      tenant_id: 't-1',
      students: { deleted_at: null },
      programs: {},
    });
    expect(arg).toEqual(
      expect.objectContaining({
        orderBy: [{ registration_number: 'asc' }, { id: 'asc' }],
        skip: 0,
        take: 100,
      }),
    );
    expect(arg.select).toEqual({
      id: true,
      registration_number: true,
      students: {
        select: {
          organization_id: true,
          profiles: { select: { full_name: true } },
        },
      },
      programs: {
        select: { organization_id: true, program_name: true },
      },
    });
  });

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.findAll('user-1')).rejects.toThrow(ForbiddenException);
    expect(
      mockPrisma.student_program_enrollments.findMany,
    ).not.toHaveBeenCalled();
  });
});
