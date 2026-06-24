import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CourseMaterialsController } from './course-materials.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CourseMaterialsController', () => {
  let controller: CourseMaterialsController;

  const mockPrisma = {
    course_materials: { findMany: jest.fn() },
  };
  const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as never;
  const id1 = '11111111-1111-1111-1111-111111111111';
  const id2 = '22222222-2222-2222-2222-222222222222';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CourseMaterialsController],
      providers: [{ provide: PrismaService, useValue: mockPrisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CourseMaterialsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns [] when no course ids supplied', async () => {
    expect(await controller.byCourses(req, '')).toEqual([]);
    expect(mockPrisma.course_materials.findMany).not.toHaveBeenCalled();
  });

  it('queries materials scoped to the caller tenant', async () => {
    mockPrisma.course_materials.findMany.mockResolvedValue([{ id: 'm-1' }]);
    await controller.byCourses(req, `${id1},${id2}`);
    expect(mockPrisma.course_materials.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't-1', course_id: { in: [id1, id2] } },
      }),
    );
  });

  it('rejects non-uuid course ids', async () => {
    await expect(controller.byCourses(req, 'not-a-uuid')).rejects.toThrow(
      BadRequestException,
    );
  });

  describe('byClass', () => {
    it('returns [] when no classId supplied', async () => {
      expect(await controller.byClass(req, '')).toEqual([]);
      expect(mockPrisma.course_materials.findMany).not.toHaveBeenCalled();
    });

    it('queries materials by class_id scoped to the caller tenant', async () => {
      mockPrisma.course_materials.findMany.mockResolvedValue([{ id: 'm-1' }]);
      await controller.byClass(req, id1);
      expect(mockPrisma.course_materials.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't-1', class_id: id1 },
        }),
      );
    });

    it('rejects a non-uuid classId', async () => {
      await expect(controller.byClass(req, 'not-a-uuid')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
