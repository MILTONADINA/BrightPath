import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CourseMaterialsController } from './course-materials.controller';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';
import { UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CourseMaterialsController', () => {
  let controller: CourseMaterialsController;

  const mockQuery = {
    listRawForClass: jest.fn(),
    listRawForCourses: jest.fn(),
  };
  const req = {
    user: { sub: 'u-1', tenant_id: 't-1' },
    userRoles: [UserRole.STUDENT],
  } as never;
  const id1 = '11111111-1111-1111-1111-111111111111';
  const id2 = '22222222-2222-2222-2222-222222222222';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CourseMaterialsController],
      providers: [{ provide: LmsMaterialsQueryService, useValue: mockQuery }],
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
    expect(mockQuery.listRawForCourses).not.toHaveBeenCalled();
  });

  it('delegates to the gated query service with caller identity + roles', async () => {
    mockQuery.listRawForCourses.mockResolvedValue([{ id: 'm-1' }]);
    await controller.byCourses(req, `${id1},${id2}`);
    expect(mockQuery.listRawForCourses).toHaveBeenCalledWith({
      tenantId: 't-1',
      userId: 'u-1',
      userRoles: [UserRole.STUDENT],
      staffCapabilityRoles: [
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
        UserRole.HOD,
      ],
      courseIds: [id1, id2],
      paging: { skip: 0, take: 100 },
    });
  });

  it('passes a validated page/limit and rejects an over-cap limit', async () => {
    mockQuery.listRawForCourses.mockResolvedValue([]);
    await controller.byCourses(req, id1, '2', '50');
    expect(mockQuery.listRawForCourses).toHaveBeenCalledWith(
      expect.objectContaining({ paging: { skip: 50, take: 50 } }),
    );
    await expect(controller.byCourses(req, id1, '1', '101')).rejects.toThrow(
      BadRequestException,
    );
    await expect(controller.byClass(req, id1, '1', '101')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects non-uuid course ids', async () => {
    await expect(controller.byCourses(req, 'not-a-uuid')).rejects.toThrow(
      BadRequestException,
    );
    expect(mockQuery.listRawForCourses).not.toHaveBeenCalled();
  });

  describe('byClass', () => {
    it('returns [] when no classId supplied', async () => {
      expect(await controller.byClass(req, '')).toEqual([]);
      expect(mockQuery.listRawForClass).not.toHaveBeenCalled();
    });

    it('delegates to the gated query service with caller identity + roles', async () => {
      mockQuery.listRawForClass.mockResolvedValue([{ id: 'm-1' }]);
      await controller.byClass(req, id1);
      expect(mockQuery.listRawForClass).toHaveBeenCalledWith({
        tenantId: 't-1',
        userId: 'u-1',
        userRoles: [UserRole.STUDENT],
        staffCapabilityRoles: [
          UserRole.ADMIN,
          UserRole.PRINCIPAL,
          UserRole.TEACHER,
          UserRole.HOD,
        ],
        classId: id1,
        paging: { skip: 0, take: 100 },
      });
    });

    it('rejects a non-uuid classId', async () => {
      await expect(controller.byClass(req, 'not-a-uuid')).rejects.toThrow(
        BadRequestException,
      );
      expect(mockQuery.listRawForClass).not.toHaveBeenCalled();
    });
  });
});
