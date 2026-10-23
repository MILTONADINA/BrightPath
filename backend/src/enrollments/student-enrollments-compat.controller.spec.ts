import { Test, TestingModule } from '@nestjs/testing';
import { StudentEnrollmentsCompatController } from './student-enrollments-compat.controller';
import { StudentEnrollmentsCompatService } from './student-enrollments-compat.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('StudentEnrollmentsCompatController + Service', () => {
  let controller: StudentEnrollmentsCompatController;

  const mockPrisma = {
    student_enrollments: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentEnrollmentsCompatController],
      providers: [
        StudentEnrollmentsCompatService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(StudentEnrollmentsCompatController);
  });

  afterEach(() => jest.clearAllMocks());

  const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('lists non-deleted enrollments filtered by class section, tenant-scoped', async () => {
    mockPrisma.student_enrollments.findMany.mockResolvedValue([
      { id: 'e-1', student_id: 's-1' },
    ]);

    const result = await controller.list(req, { class_section_id: 'class-1' });

    expect(mockPrisma.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          class_section_id: 'class-1',
          students: {
            is: {
              tenant_id: 'tenant-1',
              deleted_at: null,
              organization_id: { in: [] },
            },
          },
        },
      }),
    );
    expect(Array.isArray(result)).toBe(true);
    expect(result).toEqual([{ id: 'e-1', student_id: 's-1' }]);
  });

  it('omits the class filter when no class section is given', async () => {
    mockPrisma.student_enrollments.findMany.mockResolvedValue([]);
    await controller.list(req, {});
    const arg = mockPrisma.student_enrollments.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id: 'tenant-1',
      deleted_at: null,
      students: {
        is: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          organization_id: { in: [] },
        },
      },
    });
  });

  // Finding 13: a legacy `active` row is a currently-enrolled row.
  it.each(['enrolled', 'active'])(
    'status=%s matches both enrolled spellings (legacy `active` rows)',
    async (status) => {
      mockPrisma.student_enrollments.findMany.mockResolvedValue([]);
      await controller.list(req, { status });
      const arg = mockPrisma.student_enrollments.findMany.mock.calls[0][0];
      expect(arg.where.status).toEqual({ in: ['active', 'enrolled'] });
    },
  );

  it('status=withdrawn stays an exact match', async () => {
    mockPrisma.student_enrollments.findMany.mockResolvedValue([]);
    await controller.list(req, { status: 'withdrawn' });
    const arg = mockPrisma.student_enrollments.findMany.mock.calls[0][0];
    expect(arg.where.status).toBe('withdrawn');
  });

  // Finding 4: no silent truncation - the window is part of the contract.
  it('reads the first page with a take of at most 100 (never 1000)', async () => {
    mockPrisma.student_enrollments.findMany.mockResolvedValue([]);
    await controller.list(req, {});
    const arg = mockPrisma.student_enrollments.findMany.mock.calls[0][0];
    expect(arg.take).toBe(100);
    expect(arg.skip).toBe(0);
  });

  it('serves page 3 of 50 as skip 100 / take 50 with a total order', async () => {
    mockPrisma.student_enrollments.findMany.mockResolvedValue([]);
    await controller.list(req, { page: 3, limit: 50 });
    const arg = mockPrisma.student_enrollments.findMany.mock.calls[0][0];
    expect(arg.skip).toBe(100);
    expect(arg.take).toBe(50);
    expect(arg.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
  });

  it('clamps a limit above 100 at the service boundary', async () => {
    mockPrisma.student_enrollments.findMany.mockResolvedValue([]);
    await controller.list(req, { limit: 5000 });
    expect(mockPrisma.student_enrollments.findMany.mock.calls[0][0].take).toBe(
      100,
    );
  });
});
