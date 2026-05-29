import { Test, TestingModule } from '@nestjs/testing';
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

  // ========== BRANCH COVERAGE — falsy tenant_id arms ==========
  describe('falsy tenant_id branches', () => {
    const falsyReq = { user: { sub: 'u1', tenant_id: '' } } as any;

    it('update with falsy tenant_id omits tenant_id from where', async () => {
      await controller.update('s1', falsyReq, { name: 'Bio' } as any);
      expect(mockPrisma.subjects.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 's1' } }),
      );
    });

    it('remove with falsy tenant_id omits tenant_id from where', async () => {
      await controller.remove('s1', falsyReq);
      expect(mockPrisma.subjects.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 's1' } }),
      );
    });
  });
});
