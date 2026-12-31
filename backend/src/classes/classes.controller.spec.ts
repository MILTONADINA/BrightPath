import { SCHOOL_GRANT_DOOR_KEY } from '../auth/role-grants/school-grant-door.helper';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ClassesController } from './classes.controller';
import { ClassesGradeLevelsController } from './classes-grade-levels.controller';
import { ClassesService } from './classes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

// Proxy helper: merge controllers so existing tests calling ctrl.findAllGradeLevels etc. still work
function mergeCtrls<A, B>(a: A, b: B): A & B {
  const merged = Object.assign(Object.create(null), a, b) as any;
  for (const ctrl of [a, b] as any[]) {
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(ctrl))) {
      if (key !== 'constructor' && typeof ctrl[key] === 'function') {
        merged[key] = ctrl[key].bind(ctrl);
      }
    }
  }
  return merged;
}

describe('ClassesController', () => {
  let controller: ClassesController & ClassesGradeLevelsController;

  const mockClassesService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    enroll: jest.fn(),
    unenroll: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClassesController, ClassesGradeLevelsController],
      providers: [
        {
          provide: ClassesService,
          useValue: mockClassesService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = mergeCtrls(
      module.get<ClassesController>(ClassesController),
      module.get<ClassesGradeLevelsController>(ClassesGradeLevelsController),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    ['class read', ClassesController.prototype.findAll],
    ['class create', ClassesController.prototype.create],
    ['class update', ClassesController.prototype.update],
    ['class delete', ClassesController.prototype.remove],
    ['class timetable', ClassesController.prototype.getTimetable],
    ['grade read', ClassesGradeLevelsController.prototype.findAllGradeLevels],
    ['section read', ClassesGradeLevelsController.prototype.findAllSections],
  ])(
    'admits both advertised academic-leadership roles for %s',
    (_, handler) => {
      const roles = Reflect.getMetadata(ROLES_KEY, handler) as string[];
      expect(roles).toEqual(
        expect.arrayContaining([
          UserRole.DEPUTY_ACADEMICS,
          UserRole.DIRECTOR_OF_STUDIES,
        ]),
      );
    },
  );

  it('opens grade create to a named grant only, never to a role', () => {
    const handler = ClassesGradeLevelsController.prototype.createGradeLevel;
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    expect(Reflect.getMetadata(SCHOOL_GRANT_DOOR_KEY, handler)).toBe(
      'BP-ACADEMIC-LEVEL-001',
    );
  });

  describe('endpoint delegation', () => {
    const mockSvc = {
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
      findAll: jest.fn().mockResolvedValue({ data: [], meta: {} }),
      findOne: jest.fn().mockResolvedValue({ id: 'c1' }),
      update: jest.fn().mockResolvedValue({ id: 'c1' }),
      remove: jest.fn().mockResolvedValue({ count: 1 }),
      getStudentCount: jest.fn().mockResolvedValue({ count: 30 }),
      getTimetable: jest.fn().mockResolvedValue([]),
      findAllSections: jest.fn().mockResolvedValue([]),
      findAllGradeLevels: jest.fn().mockResolvedValue([]),
      createGradeLevel: jest.fn().mockResolvedValue({ id: 'gl1' }),
      updateGradeLevel: jest.fn().mockResolvedValue({ id: 'gl1' }),
      removeGradeLevel: jest.fn().mockResolvedValue({ count: 1 }),
    };
    let ctrl: ClassesController & ClassesGradeLevelsController;
    const scope = { tenantWide: false, organizationIds: ['org1'] };
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      organizationScope: scope,
    } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [ClassesController, ClassesGradeLevelsController],
        providers: [{ provide: ClassesService, useValue: mockSvc }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mergeCtrls(
        mod.get<ClassesController>(ClassesController),
        mod.get<ClassesGradeLevelsController>(ClassesGradeLevelsController),
      );
      jest.clearAllMocks();
    });

    it('create should pass tenant_id from request', () => {
      ctrl.create(req, { name: 'Class A' } as any);
      expect(mockSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Class A', tenant_id: 't1' }),
        scope,
      );
    });

    it('findAll should delegate with userId and pagination', () => {
      ctrl.findAll(req, {
        academic_year_id: 'ay1',
        class_teacher_id: 'teach1',
      } as any);
      expect(mockSvc.findAll).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({
          academicYearId: 'ay1',
          teacherId: 'teach1',
        }),
      );
    });

    it('findOne should pass id and tenant_id', () => {
      ctrl.findOne('c1', req);
      expect(mockSvc.findOne).toHaveBeenCalledWith('c1', 't1', scope);
    });

    it('update should pass id, tenant_id, and data', () => {
      ctrl.update('c1', { name: 'Updated' } as any, req);
      expect(mockSvc.update).toHaveBeenCalledWith(
        'c1',
        't1',
        expect.anything(),
        scope,
      );
    });

    it('remove should pass id and tenant_id', () => {
      ctrl.remove('c1', req);
      expect(mockSvc.remove).toHaveBeenCalledWith('c1', 't1', scope);
    });

    it('getStudentCount should delegate with id and tenant_id', () => {
      ctrl.getStudentCount('c1', req);
      expect(mockSvc.getStudentCount).toHaveBeenCalledWith('c1', 't1', scope);
    });

    it('getTimetable should delegate with id and tenant_id', () => {
      ctrl.getTimetable('c1', req);
      expect(mockSvc.getTimetable).toHaveBeenCalledWith('c1', 't1', scope);
    });

    it('findAllSections should delegate with userId', () => {
      const query = { limit: 10 };
      ctrl.findAllSections(req, query);
      expect(mockSvc.findAllSections).toHaveBeenCalledWith('u1', query);
    });

    it('findAllGradeLevels should delegate with userId', () => {
      ctrl.findAllGradeLevels(req);
      // The second argument is the granted-school scope: none on a label read.
      expect(mockSvc.findAllGradeLevels).toHaveBeenCalledWith('u1', undefined);
    });

    it('removeGradeLevel should delegate with id and tenant_id', () => {
      ctrl.removeGradeLevel('gl1', req);
      expect(mockSvc.removeGradeLevel).toHaveBeenCalledWith('gl1', 't1', 'u1');
    });
  });

  describe('createGradeLevel', () => {
    it('should call service with the tenant and the granted schools', async () => {
      const createGradeLevel = jest.fn().mockResolvedValue({ id: 'gl1' });
      Object.assign(mockClassesService, { createGradeLevel });
      const r = await controller.createGradeLevel(
        {
          user: { sub: 'u1' },
          tenantId: 't1',
          organizationScope: { tenantWide: false, organizationIds: ['org1'] },
        } as any,
        {} as any,
      );
      expect(r).toEqual({ id: 'gl1' });
      // The school comes from the grant, never from the caller's own say.
      expect(createGradeLevel).toHaveBeenCalledWith('t1', ['org1'], {});
    });
  });
  describe('updateGradeLevel', () => {
    it('should call service with the request tenant and actor', async () => {
      const updateGradeLevel = jest.fn().mockResolvedValue({ id: 'gl1' });
      Object.assign(mockClassesService, { updateGradeLevel });
      const r = await controller.updateGradeLevel(
        'gl1',
        {} as any,
        { user: { sub: 'u1', tenant_id: 't1' } } as any,
      );
      expect(r).toEqual({ id: 'gl1' });
      // The tenant and actor come from the authenticated request.
      expect(updateGradeLevel).toHaveBeenCalledWith('gl1', 't1', {}, 'u1');
    });
  });

  // ===== BRANCH: req.user with null tenant_id (refused) =====
  describe('classes controller — null tenant_id is refused', () => {
    const reqNullTenant = { user: { sub: 'u1', tenant_id: null } } as any;

    it('create with null tenant_id is refused', async () => {
      mockClassesService.create.mockResolvedValue({ id: 'c1' });
      await expect(
        Promise.resolve().then(() => controller.create(reqNullTenant, {})),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.create).not.toHaveBeenCalled();
    });

    it('findOne with null tenant_id', async () => {
      mockClassesService.findOne = jest.fn().mockResolvedValue({ id: 'c1' });
      await expect(
        Promise.resolve().then(() => controller.findOne('c1', reqNullTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.findOne).not.toHaveBeenCalled();
    });

    it('update with null tenant_id', async () => {
      mockClassesService.update.mockResolvedValue({ id: 'c1' });
      await expect(
        Promise.resolve().then(() =>
          controller.update('c1', {}, reqNullTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.update).not.toHaveBeenCalled();
    });

    it('getStudentCount with null tenant_id', async () => {
      (mockClassesService as any).getStudentCount = jest
        .fn()
        .mockResolvedValue(5);
      await expect(
        Promise.resolve().then(() =>
          controller.getStudentCount('c1', reqNullTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.getStudentCount).not.toHaveBeenCalled();
    });

    it('getTimetable with null tenant_id', async () => {
      (mockClassesService as any).getTimetable = jest
        .fn()
        .mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getTimetable('c1', reqNullTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.getTimetable).not.toHaveBeenCalled();
    });

    it('remove with null tenant_id', async () => {
      mockClassesService.remove.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.remove('c1', reqNullTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.remove).not.toHaveBeenCalled();
    });

    it('updateGradeLevel with null tenant_id', async () => {
      (mockClassesService as any).updateGradeLevel = jest
        .fn()
        .mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.updateGradeLevel('gl1', {}, reqNullTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.updateGradeLevel).not.toHaveBeenCalled();
    });

    it('removeGradeLevel with null tenant_id', async () => {
      (mockClassesService as any).removeGradeLevel = jest
        .fn()
        .mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.removeGradeLevel('gl1', reqNullTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockClassesService.removeGradeLevel).not.toHaveBeenCalled();
    });
  });
});
