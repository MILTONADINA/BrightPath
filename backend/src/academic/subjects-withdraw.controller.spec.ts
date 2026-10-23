import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SubjectsWithdrawController } from './subjects-withdraw.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SubjectsWithdrawController', () => {
  let controller: SubjectsWithdrawController;

  const mockPrisma = {
    student_course_enrollments: { findFirst: jest.fn(), update: jest.fn() },
    user_roles: { findMany: jest.fn() },
  };
  const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as never;

  beforeEach(async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsWithdrawController],
      providers: [{ provide: PrismaService, useValue: mockPrisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SubjectsWithdrawController);
  });

  afterEach(() => jest.clearAllMocks());

  it('soft-withdraws an enrollment in the caller tenant', async () => {
    mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
      id: 'e-1',
      students: { organization_id: 'school-a' },
    });
    mockPrisma.student_course_enrollments.update.mockResolvedValue({
      id: 'e-1',
      status: 'withdrawn',
    });

    await controller.withdraw(req, 'e-1', {});

    expect(
      mockPrisma.student_course_enrollments.findFirst,
    ).toHaveBeenCalledWith({
      where: { id: 'e-1', tenant_id: 't-1' },
      select: { id: true },
    });
    const arg = mockPrisma.student_course_enrollments.update.mock.calls[0][0];
    expect(arg.data.status).toBe('withdrawn');
    expect(arg.where).toEqual({
      id: 'e-1',
      tenant_id: 't-1',
      students: { organization_id: 'school-a' },
    });
  });

  it('404s when the enrollment is not in the tenant', async () => {
    mockPrisma.student_course_enrollments.findFirst.mockResolvedValue(null);
    await expect(controller.withdraw(req, 'e-x', {})).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrisma.student_course_enrollments.update).not.toHaveBeenCalled();
  });

  it('404s when an authorized enrollment disappears before the update', async () => {
    mockPrisma.student_course_enrollments.findFirst
      .mockResolvedValueOnce({
        id: 'e-race',
        students: { organization_id: 'school-a' },
      })
      .mockResolvedValueOnce(null);

    await expect(controller.withdraw(req, 'e-race', {})).rejects.toThrow(
      NotFoundException,
    );
    expect(
      mockPrisma.student_course_enrollments.findFirst,
    ).toHaveBeenCalledTimes(2);
    expect(mockPrisma.student_course_enrollments.update).not.toHaveBeenCalled();
  });
});
