import { Test, TestingModule } from '@nestjs/testing';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('EnrollmentsController', () => {
  let controller: EnrollmentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnrollmentsController],
      providers: [
        { provide: EnrollmentsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<EnrollmentsController>(EnrollmentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // =========================================================================
  // Helpers
  // =========================================================================
  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;

  const getSvc = () => controller['enrollmentsService'] as any;

  // =========================================================================
  // findAll
  // =========================================================================
  describe('findAll', () => {
    it('should pass filters and pagination to service', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [], meta: {} });

      await controller.findAll(mockReq(), { page: 2, limit: 10 } as any, 'cs-1', 'ay-1', 'enrolled');

      expect(getSvc().findAll).toHaveBeenCalledWith('tenant-1', {
        classSectionId: 'cs-1',
        academicYearId: 'ay-1',
        status: 'enrolled',
        page: 2,
        limit: 10,
      });
    });

    it('should default page=1 and limit=25', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [] });

      await controller.findAll(mockReq(), {} as any);

      expect(getSvc().findAll).toHaveBeenCalledWith('tenant-1', expect.objectContaining({ page: 1, limit: 25 }));
    });
  });

  // =========================================================================
  // getStats
  // =========================================================================
  describe('getStats', () => {
    it('should return stats for tenant', async () => {
      getSvc().getStats = jest.fn().mockResolvedValue({ total: 100 });

      const result = await controller.getStats(mockReq(), 'ay-1');

      expect(getSvc().getStats).toHaveBeenCalledWith('tenant-1', 'ay-1');
      expect(result.total).toBe(100);
    });
  });

  // =========================================================================
  // checkExisting
  // =========================================================================
  describe('checkExisting', () => {
    it('should delegate to service with all params', async () => {
      getSvc().checkExisting = jest.fn().mockResolvedValue({ exists: true });

      await controller.checkExisting(mockReq(), 's1', 'cs1', 'ay1', 'enrolled');

      expect(getSvc().checkExisting).toHaveBeenCalledWith('tenant-1', 's1', 'cs1', 'ay1', 'enrolled');
    });
  });

  // =========================================================================
  // findByStudent / findByStudentDetailed
  // =========================================================================
  describe('findByStudent', () => {
    it('should return enrollments for student', async () => {
      getSvc().findByStudent = jest.fn().mockResolvedValue([{ id: 'e1' }]);

      const result = await controller.findByStudent(mockReq(), 's1');

      expect(getSvc().findByStudent).toHaveBeenCalledWith('tenant-1', 's1');
      expect(result).toHaveLength(1);
    });
  });

  describe('findByStudentDetailed', () => {
    it('should return detailed enrollments for student', async () => {
      getSvc().findByStudentDetailed = jest.fn().mockResolvedValue([]);

      await controller.findByStudentDetailed(mockReq(), 's1');

      expect(getSvc().findByStudentDetailed).toHaveBeenCalledWith('tenant-1', 's1');
    });
  });

  // =========================================================================
  // findByClass / findByClassDetailed
  // =========================================================================
  describe('findByClass', () => {
    it('should default status to enrolled', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);

      await controller.findByClass(mockReq(), 'cs1');

      expect(getSvc().findByClass).toHaveBeenCalledWith('tenant-1', 'cs1', 'enrolled');
    });

    it('should use provided status', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);

      await controller.findByClass(mockReq(), 'cs1', 'withdrawn');

      expect(getSvc().findByClass).toHaveBeenCalledWith('tenant-1', 'cs1', 'withdrawn');
    });
  });

  describe('findByClassDetailed', () => {
    it('should default status to enrolled', async () => {
      getSvc().findByClassDetailed = jest.fn().mockResolvedValue([]);

      await controller.findByClassDetailed(mockReq(), 'cs1');

      expect(getSvc().findByClassDetailed).toHaveBeenCalledWith('tenant-1', 'cs1', 'enrolled');
    });
  });

  // =========================================================================
  // getClassStats / getActiveCount
  // =========================================================================
  describe('getClassStats', () => {
    it('should return class stats', async () => {
      getSvc().getClassStats = jest.fn().mockResolvedValue({ total: 30 });

      const result = await controller.getClassStats(mockReq(), 'cs1');

      expect(getSvc().getClassStats).toHaveBeenCalledWith('tenant-1', 'cs1');
      expect(result.total).toBe(30);
    });
  });

  describe('getActiveCount', () => {
    it('should wrap count in object', async () => {
      getSvc().getActiveCount = jest.fn().mockResolvedValue(25);

      const result = await controller.getActiveCount(mockReq(), 'cs1');

      expect(result).toEqual({ count: 25 });
    });
  });

  // =========================================================================
  // findOne
  // =========================================================================
  describe('findOne', () => {
    it('should return single enrollment', async () => {
      getSvc().findOne = jest.fn().mockResolvedValue({ id: 'e1' });

      const result = await controller.findOne(mockReq(), 'e1');

      expect(getSvc().findOne).toHaveBeenCalledWith('tenant-1', 'e1');
      expect(result.id).toBe('e1');
    });
  });

  // =========================================================================
  // create
  // =========================================================================
  describe('create', () => {
    it('should create enrollment with tenant_id', async () => {
      getSvc().create = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.create({ student_id: 's1', class_section_id: 'cs1' } as any, mockReq());

      expect(getSvc().create).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'tenant-1', student_id: 's1' }),
      );
    });
  });

  // =========================================================================
  // bulkEnroll
  // =========================================================================
  describe('bulkEnroll', () => {
    it('should map enrollments with tenant_id', async () => {
      getSvc().bulkEnroll = jest.fn().mockResolvedValue({ count: 2 });

      const dto = { enrollments: [{ student_id: 's1' }, { student_id: 's2' }] };
      await controller.bulkEnroll(dto as any, mockReq());

      expect(getSvc().bulkEnroll).toHaveBeenCalledWith([
        expect.objectContaining({ tenant_id: 'tenant-1', student_id: 's1' }),
        expect.objectContaining({ tenant_id: 'tenant-1', student_id: 's2' }),
      ]);
    });
  });

  // =========================================================================
  // bulkEnrollStudents
  // =========================================================================
  describe('bulkEnrollStudents', () => {
    it('should pass all params to service', async () => {
      getSvc().bulkEnrollStudents = jest.fn().mockResolvedValue({ count: 3 });

      const dto = {
        studentIds: ['s1', 's2'],
        classSectionId: 'cs1',
        gradeLevelId: 'gl1',
        academicYearId: 'ay1',
      };
      await controller.bulkEnrollStudents(dto as any, mockReq());

      expect(getSvc().bulkEnrollStudents).toHaveBeenCalledWith(['s1', 's2'], 'cs1', 'gl1', 'ay1', 'tenant-1');
    });
  });

  // =========================================================================
  // promote / batchPromote
  // =========================================================================
  describe('promote', () => {
    it('should promote enrollments', async () => {
      getSvc().promote = jest.fn().mockResolvedValue({ promoted: 5 });

      const dto = {
        fromClassSectionId: 'from',
        toClassSectionId: 'to',
        toGradeLevelId: 'gl',
        academicYearId: 'ay',
      };
      await controller.promote(mockReq(), dto as any);

      expect(getSvc().promote).toHaveBeenCalledWith('tenant-1', 'from', 'to', 'gl', 'ay');
    });
  });

  describe('batchPromote', () => {
    it('should batch promote specific enrollments', async () => {
      getSvc().batchPromote = jest.fn().mockResolvedValue({ promoted: 3 });

      const dto = {
        enrollmentIds: ['e1', 'e2'],
        toClassSectionId: 'to',
        toGradeLevelId: 'gl',
        academicYearId: 'ay',
      };
      await controller.batchPromote(mockReq(), dto as any);

      expect(getSvc().batchPromote).toHaveBeenCalledWith('tenant-1', ['e1', 'e2'], 'to', 'gl', 'ay');
    });
  });

  // =========================================================================
  // batchWithdraw
  // =========================================================================
  describe('batchWithdraw', () => {
    it('should batch withdraw enrollments', async () => {
      getSvc().batchWithdraw = jest.fn().mockResolvedValue({ withdrawn: 2 });

      const dto = { enrollmentIds: ['e1', 'e2'], reason: 'Left school' };
      await controller.batchWithdraw(mockReq(), dto as any);

      expect(getSvc().batchWithdraw).toHaveBeenCalledWith('tenant-1', ['e1', 'e2'], 'Left school');
    });
  });

  // =========================================================================
  // update
  // =========================================================================
  describe('update', () => {
    it('should update enrollment', async () => {
      getSvc().update = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.update(mockReq(), 'e1', { status: 'active' } as any);

      expect(getSvc().update).toHaveBeenCalledWith('tenant-1', 'e1', { status: 'active' });
    });
  });

  // =========================================================================
  // withdraw / transfer / complete / delete
  // =========================================================================
  describe('withdraw', () => {
    it('should withdraw enrollment with reason', async () => {
      getSvc().withdraw = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.withdraw(mockReq(), 'e1', { reason: 'Moved' } as any);

      expect(getSvc().withdraw).toHaveBeenCalledWith('tenant-1', 'e1', 'Moved');
    });
  });

  describe('transfer', () => {
    it('should transfer enrollment to new class', async () => {
      getSvc().transfer = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.transfer(mockReq(), 'e1', {
        newClassSectionId: 'cs2',
        newGradeLevelId: 'gl2',
      } as any);

      expect(getSvc().transfer).toHaveBeenCalledWith('tenant-1', 'e1', 'cs2', 'gl2');
    });
  });

  describe('complete', () => {
    it('should mark enrollment complete', async () => {
      getSvc().complete = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.complete(mockReq(), 'e1');

      expect(getSvc().complete).toHaveBeenCalledWith('tenant-1', 'e1');
    });
  });

  describe('delete', () => {
    it('should delete enrollment', async () => {
      getSvc().delete = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.delete(mockReq(), 'e1');

      expect(getSvc().delete).toHaveBeenCalledWith('tenant-1', 'e1');
    });
  });
});
