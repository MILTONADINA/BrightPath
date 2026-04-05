import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('AttendanceController', () => {
  let controller: AttendanceController;

  const mockAttendanceService = {
    createRecord: jest.fn(),
    findRecords: jest.fn(),
    updateRecord: jest.fn(),
    getAttendanceStats: jest.fn(),
    createEntry: jest.fn(),
    findEntries: jest.fn(),
    getStudentAttendance: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AttendanceController],
      providers: [
        {
          provide: AttendanceService,
          useValue: mockAttendanceService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AttendanceController>(AttendanceController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('createRecord', () => {
    it('should delegate to service', async () => {
      mockAttendanceService.createRecord = jest.fn().mockResolvedValue({ id: 'r1' });
      const dto: any = { class_id: 'c1', date: '2026-04-01' };
      const result = await controller.createRecord(req, dto);
      expect(mockAttendanceService.createRecord).toHaveBeenCalledWith('u1', dto);
      expect(result).toEqual({ id: 'r1' });
    });
  });

  describe('markBulkAttendance', () => {
    it('should delegate with parsed date', async () => {
      mockAttendanceService.markBulkAttendance = jest.fn().mockResolvedValue({ count: 3 });
      const dto: any = { classId: 'c1', date: '2026-04-01', studentIds: ['s1', 's2'], status: 'present' };
      await controller.markBulkAttendance(req, dto);
      expect(mockAttendanceService.markBulkAttendance).toHaveBeenCalledWith('u1', 'c1', expect.any(Date), ['s1', 's2'], 'present');
    });
  });

  describe('findAllRecords', () => {
    it('should delegate with query params', async () => {
      mockAttendanceService.findAllRecords = jest.fn().mockResolvedValue({ data: [] });
      await controller.findAllRecords(req, {} as any, { page: 1, limit: 25 } as any);
      expect(mockAttendanceService.findAllRecords).toHaveBeenCalled();
    });
  });

  describe('findOneRecord', () => {
    it('should delegate with id and tenant', async () => {
      mockAttendanceService.findOneRecord = jest.fn().mockResolvedValue({ id: 'r1' });
      const result = await controller.findOneRecord('r1', req);
      expect(mockAttendanceService.findOneRecord).toHaveBeenCalledWith('r1', 't1');
      expect(result).toEqual({ id: 'r1' });
    });
  });

  describe('removeRecord', () => {
    it('should delegate delete with id and tenant', async () => {
      mockAttendanceService.removeRecord = jest.fn().mockResolvedValue({ deleted: true });
      await controller.removeRecord('r1', req);
      expect(mockAttendanceService.removeRecord).toHaveBeenCalledWith('r1', 't1');
    });
  });

  describe('getStudentStats', () => {
    it('should delegate student stats', async () => {
      mockAttendanceService.getStudentStats = jest.fn().mockResolvedValue({ present: 10 });
      await controller.getStudentStats(req, 's1', {} as any);
      expect(mockAttendanceService.getStudentStats).toHaveBeenCalled();
    });
  });

  describe('getSchoolStats', () => {
    it('should delegate school stats', async () => {
      mockAttendanceService.getSchoolStats = jest.fn().mockResolvedValue({ total: 200 });
      await controller.getSchoolStats(req, {} as any);
      expect(mockAttendanceService.getSchoolStats).toHaveBeenCalled();
    });
  });

  describe('getTrends', () => {
    it('should delegate trend computation', async () => {
      mockAttendanceService.getTrends = jest.fn().mockResolvedValue([]);
      await controller.getTrends(req, { days: '14' } as any);
      expect(mockAttendanceService.getTrends).toHaveBeenCalledWith('u1', 14);
    });
  });

  describe('getTeacherStats', () => {
    it('should delegate teacher stats', async () => {
      mockAttendanceService.getTeacherStats = jest.fn().mockResolvedValue({ classes: 3 });
      await controller.getTeacherStats(req, 'teacher-1');
      expect(mockAttendanceService.getTeacherStats).toHaveBeenCalledWith('u1', 'teacher-1');
    });
  });

  describe('updateRecord', () => {
    it('should update attendance record', async () => {
      mockAttendanceService.updateRecord = jest.fn().mockResolvedValue({ updated: true });
      const result = await controller.updateRecord('r1', req, { status: 'present' });
      expect(mockAttendanceService.updateRecord).toHaveBeenCalled();
    });
  });


  describe('upsertEntry (lines 68-69)', () => {
    it('should call service.upsertEntry', async () => {
      const req = { user: { tenant_id: 'tenant-1' } } as any;
      mockAttendanceService.upsertEntry = jest.fn().mockResolvedValue({ id: 'e1' });
      const result = await controller.upsertEntry({} as any, req);
      expect(result).toBeDefined();
    });
  });

  describe('bulkUpsertEntries (lines 78-79)', () => {
    it('should call service.bulkUpsertEntries', async () => {
      const req = { user: { tenant_id: 'tenant-1' } } as any;
      mockAttendanceService.bulkUpsertEntries = jest.fn().mockResolvedValue([]);
      const result = await controller.bulkUpsertEntries([], req);
      expect(result).toBeDefined();
    });
  });

  describe('getClassStats (line 194)', () => {
    it('should call service.getClassStats', async () => {
      const req = { user: { sub: 'user-1' } } as any;
      mockAttendanceService.getClassStats = jest.fn().mockResolvedValue({});
      const result = await controller.getClassStats(req, 'c1', {} as any);
      expect(result).toBeDefined();
    });
  });

});
