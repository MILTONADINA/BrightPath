import { Test, TestingModule } from '@nestjs/testing';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ClassesController', () => {
  let controller: ClassesController;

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
      controllers: [ClassesController],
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

    controller = module.get<ClassesController>(ClassesController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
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
      findAllGradeLevels: jest.fn().mockResolvedValue([]),
      createGradeLevel: jest.fn().mockResolvedValue({ id: 'gl1' }),
      updateGradeLevel: jest.fn().mockResolvedValue({ id: 'gl1' }),
      removeGradeLevel: jest.fn().mockResolvedValue({ count: 1 }),
    };
    let ctrl: ClassesController;
    const req = { user: { sub: 'u1', tenant_id: 't1' } } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [ClassesController],
        providers: [{ provide: ClassesService, useValue: mockSvc }],
      })
        .overrideGuard(SupabaseGuard).useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<ClassesController>(ClassesController);
      jest.clearAllMocks();
    });

    it('create should pass tenant_id from request', () => {
      ctrl.create(req, { name: 'Class A' } as any);
      expect(mockSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Class A', tenant_id: 't1' }),
      );
    });

    it('findAll should delegate with userId and pagination', () => {
      ctrl.findAll(req, {} as any, 'ay1', 'teach1');
      expect(mockSvc.findAll).toHaveBeenCalledWith('u1', expect.objectContaining({
        academicYearId: 'ay1', teacherId: 'teach1',
      }));
    });

    it('findOne should pass id and tenant_id', () => {
      ctrl.findOne('c1', req);
      expect(mockSvc.findOne).toHaveBeenCalledWith('c1', 't1');
    });

    it('update should pass id, tenant_id, and data', () => {
      ctrl.update('c1', { name: 'Updated' } as any, req);
      expect(mockSvc.update).toHaveBeenCalledWith('c1', 't1', expect.anything());
    });

    it('remove should pass id and tenant_id', () => {
      ctrl.remove('c1', req);
      expect(mockSvc.remove).toHaveBeenCalledWith('c1', 't1');
    });

    it('getStudentCount should delegate with id and tenant_id', () => {
      ctrl.getStudentCount('c1', req);
      expect(mockSvc.getStudentCount).toHaveBeenCalledWith('c1', 't1');
    });

    it('getTimetable should delegate with id and tenant_id', () => {
      ctrl.getTimetable('c1', req);
      expect(mockSvc.getTimetable).toHaveBeenCalledWith('c1', 't1');
    });

    it('findAllGradeLevels should delegate with userId', () => {
      ctrl.findAllGradeLevels(req);
      expect(mockSvc.findAllGradeLevels).toHaveBeenCalledWith('u1');
    });

    it('removeGradeLevel should delegate with id and tenant_id', () => {
      ctrl.removeGradeLevel('gl1', req);
      expect(mockSvc.removeGradeLevel).toHaveBeenCalledWith('gl1', 't1');
    });
  });

  describe('createGradeLevel', () => { it('should call service', async () => { mockClassesService.createGradeLevel = jest.fn().mockResolvedValue({ id: 'gl1' }); const r = await controller.createGradeLevel({ user: { sub: 'u1' } } as any, {} as any); expect(r).toBeDefined(); }); });
  describe('updateGradeLevel', () => { it('should call service', async () => { mockClassesService.updateGradeLevel = jest.fn().mockResolvedValue({ id: 'gl1' }); const r = await controller.updateGradeLevel('gl1', {} as any, { user: { sub: 'u1', tenant_id: 't1' } } as any); expect(r).toBeDefined(); }); });

});
