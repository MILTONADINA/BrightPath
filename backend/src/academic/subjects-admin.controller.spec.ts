import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { SubjectsAdminController } from './subjects-admin.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SubjectsAdminController', () => {
  let controller: SubjectsAdminController;

  const mockPrisma = {
    subjects: {
      create: jest.fn().mockResolvedValue({ id: 's2', name: 'Science' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    grades: { count: jest.fn().mockResolvedValue(0) },
    class_subjects: { count: jest.fn().mockResolvedValue(0) },
    subject_assignments: { count: jest.fn().mockResolvedValue(0) },
  };

  const req = { user: { sub: 'u1', tenant_id: 't1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsAdminController],
      providers: [{ provide: PrismaService, useValue: mockPrisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SubjectsAdminController>(SubjectsAdminController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('create should include tenant_id from request', async () => {
    await controller.create(req, { name: 'Science' } as any);
    expect(mockPrisma.subjects.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: 'Science', tenant_id: 't1' }),
      }),
    );
  });

  it('update should scope to tenant', async () => {
    await controller.update('s1', req, { name: 'Biology' } as any);
    expect(mockPrisma.subjects.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 's1', tenant_id: 't1' } }),
    );
  });

  it('remove should scope to tenant', async () => {
    await controller.remove('s1', req);
    expect(mockPrisma.subjects.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 's1', tenant_id: 't1' } }),
    );
  });

  it('remove counts dependents scoped by subject_id + tenant', async () => {
    await controller.remove('s1', req);
    const expectedScope = { where: { subject_id: 's1', tenant_id: 't1' } };
    expect(mockPrisma.grades.count).toHaveBeenCalledWith(expectedScope);
    expect(mockPrisma.class_subjects.count).toHaveBeenCalledWith(expectedScope);
    expect(mockPrisma.subject_assignments.count).toHaveBeenCalledWith(
      expectedScope,
    );
  });

  // R9-10 sibling regression: deleting a subject would cascade-wipe grades,
  // class links and assignments. The guard must block the hard-delete when any
  // dependent record exists and must NOT call deleteMany.
  it('remove throws and does NOT delete when dependent grades exist', async () => {
    mockPrisma.grades.count.mockResolvedValueOnce(3);
    await expect(controller.remove('s1', req)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
  });

  it('remove throws when dependent class/subject assignments exist', async () => {
    mockPrisma.class_subjects.count.mockResolvedValueOnce(1);
    await expect(controller.remove('s1', req)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
  });

  // ========== R65: fail CLOSED on a missing/empty tenant_id ==========
  describe('falsy tenant_id fails closed (no cross-tenant write)', () => {
    const falsyReq = { user: { sub: 'u1', tenant_id: '' } } as any;

    it('update with falsy tenant_id throws Forbidden and does NOT write', async () => {
      await expect(
        controller.update('s1', falsyReq, { name: 'Bio' } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.subjects.updateMany).not.toHaveBeenCalled();
    });

    it('remove with falsy tenant_id throws Forbidden and does NOT delete', async () => {
      await expect(controller.remove('s1', falsyReq)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
    });
  });
});
