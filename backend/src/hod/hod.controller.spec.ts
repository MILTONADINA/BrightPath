import { Test, TestingModule } from '@nestjs/testing';
import { HodController } from './hod.controller';
import { HodService } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('HodController', () => {
  let controller: HodController;

  const mockHodService = {
    findHodDepartment: jest.fn(),
    findDepartmentById: jest.fn(),
    getStats: jest.fn(),
    findDepartmentStaff: jest.fn(),
    countDepartmentStaff: jest.fn(),
    findDepartmentSubjects: jest.fn(),
    findDelegations: jest.fn(),
    findActiveDelegations: jest.fn(),
    createDelegation: jest.fn(),
    revokeDelegation: jest.fn(),
    findPendingGrades: jest.fn(),
    verifyGrades: jest.fn(),
    findDepartmentAnnouncements: jest.fn(),
    createAnnouncement: jest.fn(),
  };

  const mockReq = {
    user: { tenant_id: 'tenant-1', sub: 'staff-1' },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HodController],
      providers: [
        { provide: HodService, useValue: mockHodService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<HodController>(HodController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== DEPARTMENT ==========

  describe('findMyDepartment', () => {
    it('should find the current HOD department', () => {
      mockHodService.findHodDepartment.mockReturnValue({ id: 'd-1', name: 'Mathematics' });
      const result = controller.findMyDepartment(mockReq);
      expect(result).toEqual({ id: 'd-1', name: 'Mathematics' });
      expect(mockHodService.findHodDepartment).toHaveBeenCalledWith('staff-1', 'tenant-1');
    });

    it('should default tenant_id and sub to empty strings when missing', () => {
      mockHodService.findHodDepartment.mockReturnValue(null);
      controller.findMyDepartment({ user: {} } as any);
      expect(mockHodService.findHodDepartment).toHaveBeenCalledWith('', '');
    });
  });

  describe('findDepartment', () => {
    it('should find department by ID', () => {
      mockHodService.findDepartmentById.mockReturnValue({ id: 'd-1' });
      const result = controller.findDepartment('d-1', mockReq);
      expect(result).toEqual({ id: 'd-1' });
      expect(mockHodService.findDepartmentById).toHaveBeenCalledWith('d-1', 'tenant-1');
    });
  });

  describe('getStats', () => {
    it('should return department statistics', () => {
      mockHodService.getStats.mockReturnValue({ staff: 10, subjects: 5 });
      const result = controller.getStats('d-1', mockReq);
      expect(result).toEqual({ staff: 10, subjects: 5 });
      expect(mockHodService.getStats).toHaveBeenCalledWith('d-1', 'tenant-1');
    });
  });

  // ========== STAFF ==========

  describe('findDepartmentStaff', () => {
    it('should list department staff members', () => {
      const staff = [{ id: 's-1', name: 'Teacher A' }];
      mockHodService.findDepartmentStaff.mockReturnValue(staff);
      const result = controller.findDepartmentStaff('d-1', mockReq);
      expect(result).toEqual(staff);
      expect(mockHodService.findDepartmentStaff).toHaveBeenCalledWith('d-1', 'tenant-1');
    });
  });

  describe('countDepartmentStaff', () => {
    it('should return staff count', () => {
      mockHodService.countDepartmentStaff.mockReturnValue({ count: 8 });
      const result = controller.countDepartmentStaff('d-1', mockReq);
      expect(result).toEqual({ count: 8 });
      expect(mockHodService.countDepartmentStaff).toHaveBeenCalledWith('d-1', 'tenant-1');
    });
  });

  // ========== SUBJECTS ==========

  describe('findDepartmentSubjects', () => {
    it('should list department subjects', () => {
      const subjects = [{ id: 'sub-1', name: 'Algebra' }];
      mockHodService.findDepartmentSubjects.mockReturnValue(subjects);
      const result = controller.findDepartmentSubjects('d-1', mockReq);
      expect(result).toEqual(subjects);
    });
  });

  // ========== DELEGATIONS ==========

  describe('findDelegations', () => {
    it('should list all delegations', () => {
      mockHodService.findDelegations.mockReturnValue([]);
      const result = controller.findDelegations('d-1', mockReq);
      expect(result).toEqual([]);
      expect(mockHodService.findDelegations).toHaveBeenCalledWith('d-1', 'tenant-1');
    });
  });

  describe('findActiveDelegations', () => {
    it('should list active delegations only', () => {
      mockHodService.findActiveDelegations.mockReturnValue([{ id: 'del-1', is_active: true }]);
      const result = controller.findActiveDelegations('d-1', mockReq);
      expect(result).toHaveLength(1);
      expect(mockHodService.findActiveDelegations).toHaveBeenCalledWith('d-1', 'tenant-1');
    });
  });

  describe('createDelegation', () => {
    it('should create a delegation with correct fields', () => {
      const dto = {
        delegate_id: 'del-staff-1',
        permission_scope: ['grades', 'attendance'],
        start_date: '2026-04-01',
        end_date: '2026-04-30',
        reason: 'Leave',
      };
      mockHodService.createDelegation.mockReturnValue({ id: 'delegation-1' });
      const result = controller.createDelegation('d-1', dto as any, mockReq);
      expect(result).toEqual({ id: 'delegation-1' });
      expect(mockHodService.createDelegation).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          department_id: 'd-1',
          delegator_id: 'staff-1',
          delegate_id: 'del-staff-1',
          permission_scope: ['grades', 'attendance'],
          reason: 'Leave',
          is_active: true,
        }),
      );
    });

    it('should handle undefined start_date and end_date', () => {
      const dto = { delegate_id: 'del-staff-1', permission_scope: ['grades'] };
      mockHodService.createDelegation.mockReturnValue({ id: 'delegation-2' });
      controller.createDelegation('d-1', dto as any, mockReq);
      expect(mockHodService.createDelegation).toHaveBeenCalledWith(
        expect.objectContaining({
          start_date: undefined,
          end_date: undefined,
        }),
      );
    });
  });

  describe('revokeDelegation', () => {
    it('should revoke a delegation', () => {
      mockHodService.revokeDelegation.mockReturnValue({ revoked: true });
      const result = controller.revokeDelegation('del-1', mockReq);
      expect(result).toEqual({ revoked: true });
      expect(mockHodService.revokeDelegation).toHaveBeenCalledWith('del-1', 'tenant-1');
    });
  });

  // ========== GRADES ==========

  describe('findPendingGrades', () => {
    it('should find pending grades for department', () => {
      mockHodService.findPendingGrades.mockReturnValue([{ id: 'g-1' }]);
      const result = controller.findPendingGrades('d-1', mockReq);
      expect(result).toEqual([{ id: 'g-1' }]);
      expect(mockHodService.findPendingGrades).toHaveBeenCalledWith('d-1', 'tenant-1');
    });
  });

  describe('verifyGrades', () => {
    it('should verify grades with gradeIds and verifierId', () => {
      const dto = { gradeIds: ['g-1', 'g-2'] };
      mockHodService.verifyGrades.mockReturnValue({ verified: 2 });
      const result = controller.verifyGrades(dto as any, mockReq);
      expect(result).toEqual({ verified: 2 });
      expect(mockHodService.verifyGrades).toHaveBeenCalledWith(['g-1', 'g-2'], 'staff-1', 'tenant-1');
    });
  });

  // ========== ANNOUNCEMENTS ==========

  describe('findAnnouncements', () => {
    it('should list department announcements', () => {
      mockHodService.findDepartmentAnnouncements.mockReturnValue([]);
      const result = controller.findAnnouncements(mockReq);
      expect(result).toEqual([]);
      expect(mockHodService.findDepartmentAnnouncements).toHaveBeenCalledWith('staff-1', 'tenant-1');
    });
  });

  describe('createAnnouncement', () => {
    it('should create a department announcement', () => {
      const dto = {
        title: 'Meeting',
        content: 'Dept meeting at 3pm',
        target_audience: 'all_staff',
      };
      mockHodService.createAnnouncement.mockReturnValue({ id: 'ann-1' });
      const result = controller.createAnnouncement(dto as any, mockReq);
      expect(result).toEqual({ id: 'ann-1' });
      expect(mockHodService.createAnnouncement).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          author_id: 'staff-1',
          title: 'Meeting',
          content: 'Dept meeting at 3pm',
          target_audience: 'all_staff',
          publish_at: expect.any(Date),
        }),
      );
    });
  });
});
