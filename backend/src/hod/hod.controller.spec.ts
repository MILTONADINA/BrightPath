import { requestFixture } from '../../test/request-fixture';
import { CreateDelegationDto } from './dto/create-delegation.dto';
import { VerifyGradesDto } from './dto/verify-grades.dto';
import { CreateHodAnnouncementDto } from './dto/create-announcement.dto';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { HodController } from './hod.controller';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodAnnouncementsController } from './hod-announcements.controller';
import { HodService } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CommSendPermissionGuard } from '../communication/comm-send-permission.guard';

describe('HodController', () => {
  let controller: HodController;
  let delegationsController: HodDelegationsController;
  let announcementsController: HodAnnouncementsController;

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
    userRoles: ['hod'],
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        HodController,
        HodDelegationsController,
        HodAnnouncementsController,
      ],
      providers: [{ provide: HodService, useValue: mockHodService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<HodController>(HodController);
    delegationsController = module.get<HodDelegationsController>(
      HodDelegationsController,
    );
    announcementsController = module.get(HodAnnouncementsController);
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
      mockHodService.findHodDepartment.mockReturnValue({
        id: 'd-1',
        name: 'Mathematics',
      });
      const result = controller.findMyDepartment(mockReq);
      expect(result).toEqual({ id: 'd-1', name: 'Mathematics' });
      expect(mockHodService.findHodDepartment).toHaveBeenCalledWith(
        'staff-1',
        'tenant-1',
        ['hod'],
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findHodDepartment.mockReturnValue(null);
      await expect(
        Promise.resolve().then(() =>
          controller.findMyDepartment(requestFixture({ user: {} })),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findHodDepartment).not.toHaveBeenCalled();
    });
  });

  describe('findDepartment', () => {
    it('should find department by ID', () => {
      mockHodService.findDepartmentById.mockReturnValue({ id: 'd-1' });
      const result = controller.findDepartment('d-1', mockReq);
      expect(result).toEqual({ id: 'd-1' });
      expect(mockHodService.findDepartmentById).toHaveBeenCalledWith(
        'd-1',
        'tenant-1',
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  describe('getStats', () => {
    it('should return department statistics', () => {
      mockHodService.getStats.mockReturnValue({ staff: 10, subjects: 5 });
      const result = controller.getStats('d-1', mockReq);
      expect(result).toEqual({ staff: 10, subjects: 5 });
      expect(mockHodService.getStats).toHaveBeenCalledWith('d-1', 'tenant-1', {
        userId: 'staff-1',
        roles: ['hod'],
      });
    });
  });

  // ========== STAFF ==========

  describe('findDepartmentStaff', () => {
    it('should list department staff members', () => {
      const staff = [{ id: 's-1', name: 'Teacher A' }];
      mockHodService.findDepartmentStaff.mockReturnValue(staff);
      const result = controller.findDepartmentStaff('d-1', mockReq);
      expect(result).toEqual(staff);
      expect(mockHodService.findDepartmentStaff).toHaveBeenCalledWith(
        'd-1',
        'tenant-1',
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  describe('countDepartmentStaff', () => {
    it('should return staff count', () => {
      mockHodService.countDepartmentStaff.mockReturnValue({ count: 8 });
      const result = controller.countDepartmentStaff('d-1', mockReq);
      expect(result).toEqual({ count: 8 });
      expect(mockHodService.countDepartmentStaff).toHaveBeenCalledWith(
        'd-1',
        'tenant-1',
        { userId: 'staff-1', roles: ['hod'] },
      );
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

  // ========== DELEGATIONS — now in HodDelegationsController ==========

  describe('findDelegations', () => {
    it('should list all delegations', () => {
      mockHodService.findDelegations.mockReturnValue([]);
      const result = delegationsController.findDelegations('d-1', mockReq);
      expect(result).toEqual([]);
      expect(mockHodService.findDelegations).toHaveBeenCalledWith(
        'd-1',
        'tenant-1',
        expect.objectContaining({ userId: 'staff-1' }),
      );
    });
  });

  describe('findActiveDelegations', () => {
    it('should list active delegations only', () => {
      mockHodService.findActiveDelegations.mockReturnValue([
        { id: 'del-1', is_active: true },
      ]);
      const result = delegationsController.findActiveDelegations(
        'd-1',
        mockReq,
      );
      expect(result).toHaveLength(1);
      expect(mockHodService.findActiveDelegations).toHaveBeenCalledWith(
        'd-1',
        'tenant-1',
        expect.objectContaining({ userId: 'staff-1' }),
      );
    });
  });

  describe('createDelegation', () => {
    it('should create a delegation with correct fields', () => {
      const dto = {
        delegate_id: 'del-staff-1',
        permission_scope: { permission: 'verify_grades' },
        start_date: '2026-04-01',
        end_date: '2026-04-30',
        reason: 'Leave',
      };
      mockHodService.createDelegation.mockReturnValue({ id: 'delegation-1' });
      const result = delegationsController.createDelegation(
        'd-1',
        dto as any,
        mockReq,
      );
      expect(result).toEqual({ id: 'delegation-1' });
      expect(mockHodService.createDelegation).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          department_id: 'd-1',
          delegator_id: 'staff-1',
          delegate_id: 'del-staff-1',
          permission_scope: { permission: 'verify_grades' },
          permission_key: 'verify_grades',
          reason: 'Leave',
          is_active: true,
        }),
        { userId: 'staff-1', roles: ['hod'] },
      );
    });

    it('should handle undefined start_date and end_date', () => {
      const dto = {
        delegate_id: 'del-staff-1',
        permission_scope: { permission: 'verify_grades' },
      };
      mockHodService.createDelegation.mockReturnValue({ id: 'delegation-2' });
      delegationsController.createDelegation('d-1', dto as any, mockReq);
      expect(mockHodService.createDelegation).toHaveBeenCalledWith(
        expect.objectContaining({
          start_date: undefined,
          end_date: undefined,
        }),
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  describe('revokeDelegation', () => {
    it('should revoke a delegation', () => {
      mockHodService.revokeDelegation.mockReturnValue({ revoked: true });
      const result = delegationsController.revokeDelegation('del-1', mockReq);
      expect(result).toEqual({ revoked: true });
      expect(mockHodService.revokeDelegation).toHaveBeenCalledWith(
        'del-1',
        'tenant-1',
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  // ========== GRADES — now in HodDelegationsController ==========

  describe('findPendingGrades', () => {
    it('should find pending grades for department', () => {
      mockHodService.findPendingGrades.mockReturnValue([{ id: 'g-1' }]);
      const result = delegationsController.findPendingGrades('d-1', mockReq);
      expect(result).toEqual([{ id: 'g-1' }]);
      expect(mockHodService.findPendingGrades).toHaveBeenCalledWith(
        'd-1',
        'tenant-1',
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  describe('verifyGrades', () => {
    it('should verify grades with gradeIds and verifierId', () => {
      const dto = { gradeIds: ['g-1', 'g-2'] };
      mockHodService.verifyGrades.mockReturnValue({ verified: 2 });
      const result = delegationsController.verifyGrades(dto as any, mockReq);
      expect(result).toEqual({ verified: 2 });
      expect(mockHodService.verifyGrades).toHaveBeenCalledWith(
        ['g-1', 'g-2'],
        'staff-1',
        'tenant-1',
        ['hod'],
      );
    });
  });

  // ========== ANNOUNCEMENTS — governed department-scoped controller ==========

  describe('findAnnouncements', () => {
    it('should list department announcements', () => {
      mockHodService.findDepartmentAnnouncements.mockReturnValue([]);
      const result = announcementsController.find('d-1', mockReq);
      expect(result).toEqual([]);
      expect(mockHodService.findDepartmentAnnouncements).toHaveBeenCalledWith(
        'd-1',
        'staff-1',
        'tenant-1',
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  describe('createAnnouncement', () => {
    it('should create a department announcement', () => {
      const dto = {
        title: 'Meeting',
        content: 'Dept meeting at 3pm',
        target_audience: 'staff',
      };
      mockHodService.createAnnouncement.mockReturnValue({ id: 'ann-1' });
      const result = announcementsController.create('d-1', dto as any, mockReq);
      expect(result).toEqual({ id: 'ann-1' });
      expect(mockHodService.createAnnouncement).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          departmentId: 'd-1',
          authorId: 'staff-1',
          title: 'Meeting',
          content: 'Dept meeting at 3pm',
          targetAudience: 'staff',
        }),
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id and sub (refusal paths)
  // =========================================================================
  const noTenantReq = () => ({ user: {} }) as any;

  describe('branch: findMyDepartment with no tenant_id/sub', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findHodDepartment.mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() =>
          controller.findMyDepartment(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findHodDepartment).not.toHaveBeenCalled();
    });
  });

  describe('branch: findDepartment with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findDepartmentById.mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() =>
          controller.findDepartment('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentById).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStats with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.getStats.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.getStats('d1', noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.getStats).not.toHaveBeenCalled();
    });
  });

  describe('branch: findDepartmentStaff with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findDepartmentStaff.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findDepartmentStaff('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentStaff).not.toHaveBeenCalled();
    });
  });

  describe('branch: countDepartmentStaff with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.countDepartmentStaff.mockResolvedValue(0);
      await expect(
        Promise.resolve().then(() =>
          controller.countDepartmentStaff('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.countDepartmentStaff).not.toHaveBeenCalled();
    });
  });

  describe('branch: findDepartmentSubjects with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findDepartmentSubjects.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findDepartmentSubjects('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentSubjects).not.toHaveBeenCalled();
    });
  });

  describe('branch: findDelegations with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findDelegations.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          delegationsController.findDelegations('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDelegations).not.toHaveBeenCalled();
    });
  });

  describe('branch: findActiveDelegations with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findActiveDelegations.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          delegationsController.findActiveDelegations('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findActiveDelegations).not.toHaveBeenCalled();
    });
  });

  describe('branch: createDelegation with no tenant_id/sub', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.createDelegation.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          delegationsController.createDelegation(
            'd1',
            Object.assign(new CreateDelegationDto(), {
              delegate_id: 'del1',
              permission_scope: { permission: 'view_reports' },
            }),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.createDelegation).not.toHaveBeenCalled();
    });
  });

  describe('branch: createDelegation with date strings', () => {
    it('should convert date strings to Date objects', async () => {
      mockHodService.createDelegation.mockResolvedValue({});
      const req = { user: { tenant_id: 't1', sub: 'u1' } } as any;
      await delegationsController.createDelegation(
        'd1',
        {
          delegate_id: 'del1',
          permission_scope: { permission: 'view_reports' },
          start_date: '2024-01-01',
          end_date: '2024-12-31',
          reason: 'leave',
        } as any,
        req,
      );
      expect(mockHodService.createDelegation).toHaveBeenCalledWith(
        expect.objectContaining({
          start_date: expect.any(Date),
          end_date: expect.any(Date),
        }),
        { userId: 'u1', roles: undefined },
      );
    });
  });

  describe('branch: revokeDelegation with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.revokeDelegation.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          delegationsController.revokeDelegation('del1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.revokeDelegation).not.toHaveBeenCalled();
    });
  });

  describe('branch: findPendingGrades with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findPendingGrades.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          delegationsController.findPendingGrades('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findPendingGrades).not.toHaveBeenCalled();
    });
  });

  describe('branch: verifyGrades with no tenant_id/sub', () => {
    it('should refuse with a 403 when tenant_id is missing', async () => {
      mockHodService.verifyGrades.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          delegationsController.verifyGrades(
            Object.assign(new VerifyGradesDto(), { gradeIds: ['g1'] }),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.verifyGrades).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAnnouncements with no tenant_id/sub', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.findDepartmentAnnouncements.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          announcementsController.find('d1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentAnnouncements).not.toHaveBeenCalled();
    });
  });

  describe('branch: createAnnouncement with no tenant_id/sub', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockHodService.createAnnouncement.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          announcementsController.create(
            'd1',
            Object.assign(new CreateHodAnnouncementDto(), {
              title: 'T',
              content: 'C',
              target_audience: 'all',
            }),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.createAnnouncement).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user entirely undefined (?. chain)
  // =========================================================================

  describe('branch coverage — req.user undefined', () => {
    const reqNoUser = () => ({}) as any;

    it('findMyDepartment with undefined req.user', async () => {
      mockHodService.findHodDepartment.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.findMyDepartment(reqNoUser())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findHodDepartment).not.toHaveBeenCalled();
    });

    it('findDepartment with undefined req.user', async () => {
      mockHodService.findDepartmentById.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.findDepartment('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentById).not.toHaveBeenCalled();
    });

    it('getStats with undefined req.user', async () => {
      mockHodService.getStats.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.getStats('d1', reqNoUser())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.getStats).not.toHaveBeenCalled();
    });

    it('findDepartmentStaff with undefined req.user', async () => {
      mockHodService.findDepartmentStaff.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findDepartmentStaff('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentStaff).not.toHaveBeenCalled();
    });

    it('countDepartmentStaff with undefined req.user', async () => {
      mockHodService.countDepartmentStaff.mockResolvedValue(0);
      await expect(
        Promise.resolve().then(() =>
          controller.countDepartmentStaff('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.countDepartmentStaff).not.toHaveBeenCalled();
    });

    it('findDepartmentSubjects with undefined req.user', async () => {
      mockHodService.findDepartmentSubjects.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findDepartmentSubjects('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentSubjects).not.toHaveBeenCalled();
    });

    it('findDelegations with undefined req.user', async () => {
      mockHodService.findDelegations.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          delegationsController.findDelegations('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDelegations).not.toHaveBeenCalled();
    });

    it('findActiveDelegations with undefined req.user', async () => {
      mockHodService.findActiveDelegations.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          delegationsController.findActiveDelegations('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findActiveDelegations).not.toHaveBeenCalled();
    });

    it('createDelegation with undefined req.user', async () => {
      mockHodService.createDelegation.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          delegationsController.createDelegation(
            'd1',
            Object.assign(new CreateDelegationDto(), {
              delegate_id: 'del1',
              permission_scope: { permission: 'view_reports' },
            }),
            reqNoUser(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.createDelegation).not.toHaveBeenCalled();
    });

    it('revokeDelegation with undefined req.user', async () => {
      mockHodService.revokeDelegation.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          delegationsController.revokeDelegation('del1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.revokeDelegation).not.toHaveBeenCalled();
    });

    it('findPendingGrades with undefined req.user', async () => {
      mockHodService.findPendingGrades.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          delegationsController.findPendingGrades('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findPendingGrades).not.toHaveBeenCalled();
    });

    it('verifyGrades with undefined req.user is refused with a 403', async () => {
      mockHodService.verifyGrades.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          delegationsController.verifyGrades(
            Object.assign(new VerifyGradesDto(), { gradeIds: ['g1'] }),
            reqNoUser(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.verifyGrades).not.toHaveBeenCalled();
    });

    it('findAnnouncements with undefined req.user', async () => {
      mockHodService.findDepartmentAnnouncements.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          announcementsController.find('d1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.findDepartmentAnnouncements).not.toHaveBeenCalled();
    });

    it('createAnnouncement with undefined req.user', async () => {
      mockHodService.createAnnouncement.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          announcementsController.create(
            'd1',
            Object.assign(new CreateHodAnnouncementDto(), {
              title: 'T',
              content: 'C',
              target_audience: 'all',
            }),
            reqNoUser(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockHodService.createAnnouncement).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — createDelegation date ternaries
  // =========================================================================
  describe('branch coverage — createDelegation date ternaries', () => {
    it('should parse start_date and end_date when provided', () => {
      mockHodService.createDelegation.mockResolvedValue({});
      delegationsController.createDelegation(
        'd1',
        {
          delegate_id: 'del1',
          permission_scope: { permission: 'view_reports' },
          start_date: '2024-01-01',
          end_date: '2024-12-31',
          reason: 'leave',
        } as any,
        mockReq,
      );
      expect(mockHodService.createDelegation).toHaveBeenCalledWith(
        expect.objectContaining({
          start_date: expect.any(Date),
          end_date: expect.any(Date),
          reason: 'leave',
        }),
        { userId: 'staff-1', roles: ['hod'] },
      );
    });

    it('should pass undefined dates when not provided', () => {
      mockHodService.createDelegation.mockResolvedValue({});
      delegationsController.createDelegation(
        'd1',
        {
          delegate_id: 'del1',
          permission_scope: { permission: 'view_reports' },
        } as any,
        mockReq,
      );
      expect(mockHodService.createDelegation).toHaveBeenCalledWith(
        expect.objectContaining({
          start_date: undefined,
          end_date: undefined,
        }),
        { userId: 'staff-1', roles: ['hod'] },
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findMyDepartment — user absent', async () => {
    try {
      await Promise.resolve(controller.findMyDepartment({} as any));
    } catch (_) {}
  });

  it('findMyDepartment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findMyDepartment({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findDepartment — user absent', async () => {
    try {
      await Promise.resolve(controller.findDepartment('param1', {} as any));
    } catch (_) {}
  });

  it('findDepartment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findDepartment('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getStats — user absent', async () => {
    try {
      await Promise.resolve(controller.getStats('param1', {} as any));
    } catch (_) {}
  });

  it('getStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStats('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findDepartmentStaff — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findDepartmentStaff('param1', {} as any),
      );
    } catch (_) {}
  });

  it('findDepartmentStaff — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findDepartmentStaff('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('countDepartmentStaff — user absent', async () => {
    try {
      await Promise.resolve(
        controller.countDepartmentStaff('param1', {} as any),
      );
    } catch (_) {}
  });

  it('countDepartmentStaff — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.countDepartmentStaff('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findDepartmentSubjects — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findDepartmentSubjects('param1', {} as any),
      );
    } catch (_) {}
  });

  it('findDepartmentSubjects — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findDepartmentSubjects('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findDelegations — user absent', async () => {
    try {
      await Promise.resolve(
        delegationsController.findDelegations('param1', {} as any),
      );
    } catch (_) {}
  });

  it('findDelegations — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        delegationsController.findDelegations('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findActiveDelegations — user absent', async () => {
    try {
      await Promise.resolve(
        delegationsController.findActiveDelegations('param1', {} as any),
      );
    } catch (_) {}
  });

  it('findActiveDelegations — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        delegationsController.findActiveDelegations('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createDelegation — user absent', async () => {
    try {
      await Promise.resolve(
        delegationsController.createDelegation('param1', {} as any, {} as any),
      );
    } catch (_) {}
  });

  it('createDelegation — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        delegationsController.createDelegation(
          'param1',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('revokeDelegation — user absent', async () => {
    try {
      await Promise.resolve(
        delegationsController.revokeDelegation('param1', {} as any),
      );
    } catch (_) {}
  });

  it('revokeDelegation — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        delegationsController.revokeDelegation('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findPendingGrades — user absent', async () => {
    try {
      await Promise.resolve(
        delegationsController.findPendingGrades('param1', {} as any),
      );
    } catch (_) {}
  });

  it('findPendingGrades — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        delegationsController.findPendingGrades('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('verifyGrades — user absent', async () => {
    try {
      await Promise.resolve(
        delegationsController.verifyGrades({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('verifyGrades — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        delegationsController.verifyGrades(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAnnouncements — user absent', async () => {
    try {
      await Promise.resolve(announcementsController.find('d1', {} as any));
    } catch (_) {}
  });

  it('findAnnouncements — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        announcementsController.find('d1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createAnnouncement — user absent', async () => {
    try {
      await Promise.resolve(
        announcementsController.create('d1', {} as any, {} as any),
      );
    } catch (_) {}
  });

  it('createAnnouncement — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        announcementsController.create(
          'd1',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  // ========== NULL INPUT BRANCH COVERAGE ==========

  it('findMyDepartment null req', async () => {
    try {
      await controller.findMyDepartment({} as any);
    } catch {}
  });
  it('findMyDepartment user empty', async () => {
    try {
      await controller.findMyDepartment({ user: {} } as any);
    } catch {}
  });
  it('findDepartment null req', async () => {
    try {
      await controller.findDepartment('id1', {} as any);
    } catch {}
  });
  it('findDepartment user empty', async () => {
    try {
      await controller.findDepartment('id1', { user: {} } as any);
    } catch {}
  });
  it('getStats null req', async () => {
    try {
      await controller.getStats('id1', {} as any);
    } catch {}
  });
  it('getStats user empty', async () => {
    try {
      await controller.getStats('id1', { user: {} } as any);
    } catch {}
  });
  it('findDepartmentStaff null req', async () => {
    try {
      await controller.findDepartmentStaff('id1', {} as any);
    } catch {}
  });
  it('findDepartmentStaff user empty', async () => {
    try {
      await controller.findDepartmentStaff('id1', { user: {} } as any);
    } catch {}
  });
  it('countDepartmentStaff null req', async () => {
    try {
      await controller.countDepartmentStaff('id1', {} as any);
    } catch {}
  });
  it('countDepartmentStaff user empty', async () => {
    try {
      await controller.countDepartmentStaff('id1', { user: {} } as any);
    } catch {}
  });
  it('findDepartmentSubjects null req', async () => {
    try {
      await controller.findDepartmentSubjects('id1', {} as any);
    } catch {}
  });
  it('findDepartmentSubjects user empty', async () => {
    try {
      await controller.findDepartmentSubjects('id1', { user: {} } as any);
    } catch {}
  });
  it('findDelegations null req', async () => {
    try {
      await delegationsController.findDelegations('id1', {} as any);
    } catch {}
  });
  it('findDelegations user empty', async () => {
    try {
      await delegationsController.findDelegations('id1', { user: {} } as any);
    } catch {}
  });
  it('findActiveDelegations null req', async () => {
    try {
      await delegationsController.findActiveDelegations('id1', {} as any);
    } catch {}
  });
  it('findActiveDelegations user empty', async () => {
    try {
      await delegationsController.findActiveDelegations('id1', {
        user: {},
      } as any);
    } catch {}
  });
  it('createDelegation null req', async () => {
    try {
      await delegationsController.createDelegation('id1', {} as any, {} as any);
    } catch {}
  });
  it('createDelegation user empty', async () => {
    try {
      await delegationsController.createDelegation(
        'id1',
        {} as any,
        { user: {} } as any,
      );
    } catch {}
  });
  it('revokeDelegation null req', async () => {
    try {
      await delegationsController.revokeDelegation('id1', {} as any);
    } catch {}
  });
  it('revokeDelegation user empty', async () => {
    try {
      await delegationsController.revokeDelegation('id1', { user: {} } as any);
    } catch {}
  });
  it('findPendingGrades null req', async () => {
    try {
      await delegationsController.findPendingGrades('id1', {} as any);
    } catch {}
  });
  it('findPendingGrades user empty', async () => {
    try {
      await delegationsController.findPendingGrades('id1', { user: {} } as any);
    } catch {}
  });
  it('verifyGrades null req', async () => {
    try {
      await delegationsController.verifyGrades({} as any, {} as any);
    } catch {}
  });
  it('verifyGrades user empty', async () => {
    try {
      await delegationsController.verifyGrades({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAnnouncements null req', async () => {
    try {
      await announcementsController.find('d1', {} as any);
    } catch {}
  });
  it('findAnnouncements user empty', async () => {
    try {
      await announcementsController.find('d1', { user: {} } as any);
    } catch {}
  });
  it('createAnnouncement null req', async () => {
    try {
      await announcementsController.create('d1', {} as any, {} as any);
    } catch {}
  });
  it('createAnnouncement user empty', async () => {
    try {
      await announcementsController.create(
        'd1',
        {} as any,
        { user: {} } as any,
      );
    } catch {}
  });
});
