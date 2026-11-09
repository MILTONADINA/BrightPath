import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ProgramEnrollmentsService', () => {
  let service: ProgramEnrollmentsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    student_program_enrollments: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(1),
    },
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

  it('INV-TRUTH-004: 501 rows give a page of 100 with hasMore, not a silently capped list', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    const rows = Array.from({ length: 501 }, (_, i) => ({
      id: `enr-${i}`,
      registration_number: `R${String(i).padStart(4, '0')}`,
      students: {
        organization_id: 'school-a',
        profiles: { full_name: `Student ${i}` },
      },
      programs: { organization_id: 'school-a', program_name: 'Biology' },
    }));
    mockPrisma.student_program_enrollments.findMany.mockImplementationOnce(
      async (args: { take: number }) => rows.slice(0, args.take),
    );
    mockPrisma.student_program_enrollments.count.mockResolvedValueOnce(501);

    const result = await service.findAll('user-1');

    expect(result.data).toHaveLength(100);
    expect(result.meta).toMatchObject({
      total: 501,
      limit: 100,
      hasMore: true,
    });
    expect(result.meta.nextCursor).toEqual(expect.any(String));
  });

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

    expect(result.data).toEqual([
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
    expect(arg.select).toEqual({
      id: true,
      registration_number: true,
      created_at: true,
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
