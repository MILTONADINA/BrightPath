import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CourseMaterialsController } from './course-materials.controller';
import {
  CourseMaterialsByClassQueryDto,
  CourseMaterialsByCoursesQueryDto,
} from './dto/course-materials-by-courses.dto';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';
import { UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from '../lms/lms-capability.guard';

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
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CourseMaterialsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns an empty page when no course ids supplied', async () => {
    expect(await controller.byCourses(req, { courseIds: '' })).toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    });
    expect(mockQuery.listRawForCourses).not.toHaveBeenCalled();
  });

  it('delegates to the gated query service with caller identity + roles', async () => {
    mockQuery.listRawForCourses.mockResolvedValue({
      data: [{ id: 'm-1' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });
    const result = await controller.byCourses(req, {
      courseIds: `${id1},${id2}`,
    });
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
      limit: 100,
      after: undefined,
    });
    expect(result).toEqual({
      data: [{ id: 'm-1' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });
  });

  it('forwards limit and after so a later page can be requested', async () => {
    mockQuery.listRawForCourses.mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    });
    await controller.byCourses(req, {
      courseIds: id1,
      limit: 25,
      after: 'cursor-1',
    });
    expect(mockQuery.listRawForCourses).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 25, after: 'cursor-1' }),
    );
  });

  it('rejects a limit above 100 at the validation layer', async () => {
    const dto = plainToInstance(CourseMaterialsByCoursesQueryDto, {
      courseIds: id1,
      limit: '101',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('rejects non-uuid course ids', async () => {
    await expect(
      controller.byCourses(req, { courseIds: 'not-a-uuid' }),
    ).rejects.toThrow(BadRequestException);
    expect(mockQuery.listRawForCourses).not.toHaveBeenCalled();
  });

  describe('byClass', () => {
    it('returns [] when no classId supplied', async () => {
      expect(await controller.byClass(req, { classId: '' })).toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(mockQuery.listRawForClass).not.toHaveBeenCalled();
    });

    it('delegates to the gated query service with caller identity + roles', async () => {
      mockQuery.listRawForClass.mockResolvedValue({
        data: [{ id: 'm-1' }],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null },
      });
      await controller.byClass(req, { classId: id1, limit: 25, after: 'c-1' });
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
        limit: 25,
        after: 'c-1',
      });
    });

    it('defaults to a 100-row page and rejects limit > 100 in the DTO', async () => {
      mockQuery.listRawForClass.mockResolvedValue({ data: [], meta: {} });
      await controller.byClass(req, { classId: id1 });
      expect(mockQuery.listRawForClass).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 100, after: undefined }),
      );
      const dto = plainToInstance(CourseMaterialsByClassQueryDto, {
        classId: id1,
        limit: '101',
      });
      expect((await validate(dto)).map((e) => e.property)).toContain('limit');
    });

    it('rejects a non-uuid classId', async () => {
      await expect(
        controller.byClass(req, { classId: 'not-a-uuid' }),
      ).rejects.toThrow(BadRequestException);
      expect(mockQuery.listRawForClass).not.toHaveBeenCalled();
    });
  });
});
