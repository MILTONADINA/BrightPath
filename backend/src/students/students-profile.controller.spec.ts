import { Test, TestingModule } from '@nestjs/testing';
import { StudentsProfileController } from './students-profile.controller';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('StudentsProfileController', () => {
  let controller: StudentsProfileController;

  const mockStudentsService = {
    getCertificates: jest.fn(),
    getAchievements: jest.fn(),
    getCounselingSessions: jest.fn(),
    getCoursesCount: jest.fn(),
    createCounselingSession: jest.fn(),
    getByProfile: jest.fn(),
    getByProfileWithEnrollments: jest.fn(),
    getStudentIdByProfile: jest.fn(),
    bulkImport: jest.fn(),
  };

  const mockReq = (sub = 'user-1', tenantId = 'tenant-1') =>
    ({ user: { sub, tenant_id: tenantId } }) as any;

  const noTenantReq = { user: { sub: 'u1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsProfileController],
      providers: [{ provide: StudentsService, useValue: mockStudentsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StudentsProfileController>(
      StudentsProfileController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== CERTIFICATES ==========
  describe('getCertificates', () => {
    it('should call service with id and tenant_id', () => {
      mockStudentsService.getCertificates.mockResolvedValue([]);
      controller.getCertificates('s1', mockReq());
      expect(mockStudentsService.getCertificates).toHaveBeenCalledWith(
        's1',
        'tenant-1',
      );
    });

    it('should default tenant_id to empty string when missing', () => {
      controller.getCertificates('s1', noTenantReq);
      expect(mockStudentsService.getCertificates).toHaveBeenCalledWith(
        's1',
        '',
      );
    });
  });

  // ========== ACHIEVEMENTS ==========
  describe('getAchievements', () => {
    it('should call service with id and tenant_id', () => {
      mockStudentsService.getAchievements.mockResolvedValue([]);
      controller.getAchievements('s1', mockReq());
      expect(mockStudentsService.getAchievements).toHaveBeenCalledWith(
        's1',
        'tenant-1',
      );
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getAchievements.mockResolvedValue([]);
      await controller.getAchievements('s1', noTenantReq);
      expect(mockStudentsService.getAchievements).toHaveBeenCalledWith(
        's1',
        '',
      );
    });
  });

  // ========== COUNSELING SESSIONS ==========
  describe('getCounselingSessions', () => {
    it('should call service with tenant_id, studentId, and counselorId', () => {
      mockStudentsService.getCounselingSessions.mockResolvedValue([]);
      controller.getCounselingSessions(mockReq(), 's1', 'c1');
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        'tenant-1',
        's1',
        'c1',
      );
    });

    it('should pass undefined when optional params not provided', () => {
      controller.getCounselingSessions(mockReq());
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        undefined,
      );
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getCounselingSessions.mockResolvedValue([]);
      await controller.getCounselingSessions(noTenantReq);
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        '',
        undefined,
        undefined,
      );
    });

    it('should pass studentId and counselorId', async () => {
      mockStudentsService.getCounselingSessions.mockResolvedValue([]);
      await controller.getCounselingSessions(
        { user: { tenant_id: 't1' } } as any,
        's1',
        'c1',
      );
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        't1',
        's1',
        'c1',
      );
    });
  });

  // ========== COURSES COUNT ==========
  describe('getCoursesCount', () => {
    it('should call service with id and tenant_id', () => {
      mockStudentsService.getCoursesCount.mockResolvedValue({ count: 5 });
      controller.getCoursesCount('s1', mockReq());
      expect(mockStudentsService.getCoursesCount).toHaveBeenCalledWith(
        's1',
        'tenant-1',
      );
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getCoursesCount.mockResolvedValue(0);
      await controller.getCoursesCount('s1', noTenantReq);
      expect(mockStudentsService.getCoursesCount).toHaveBeenCalledWith(
        's1',
        '',
      );
    });
  });

  // ========== CREATE COUNSELING SESSION ==========
  describe('createCounselingSession', () => {
    it('should call service with data and user sub', () => {
      const data = { student_id: 's1', notes: 'Initial session' } as any;
      const req = { user: { sub: 'user-1' } } as any;
      controller.createCounselingSession(data, req);
      expect(mockStudentsService.createCounselingSession).toHaveBeenCalledWith(
        data,
        'user-1',
      );
    });

    it('should propagate errors', async () => {
      mockStudentsService.createCounselingSession.mockRejectedValue(
        new Error('Failed'),
      );
      await expect(
        controller.createCounselingSession(
          {} as any,
          { user: { sub: 'u1' } } as any,
        ),
      ).rejects.toThrow('Failed');
    });
  });

  // ========== PROFILE ENDPOINTS ==========
  describe('getByProfile', () => {
    it('should call service with profileId and tenant_id', () => {
      mockStudentsService.getByProfile.mockResolvedValue({ id: 's1' });
      controller.getByProfile('profile-1', mockReq());
      expect(mockStudentsService.getByProfile).toHaveBeenCalledWith(
        'profile-1',
        'tenant-1',
      );
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getByProfile.mockResolvedValue(null);
      await controller.getByProfile('p1', noTenantReq);
      expect(mockStudentsService.getByProfile).toHaveBeenCalledWith('p1', '');
    });
  });

  describe('getByProfileWithEnrollments', () => {
    it('should call service with profileId and tenant_id', () => {
      mockStudentsService.getByProfileWithEnrollments.mockResolvedValue({
        id: 's1',
        enrollments: [],
      });
      controller.getByProfileWithEnrollments('profile-1', mockReq());
      expect(
        mockStudentsService.getByProfileWithEnrollments,
      ).toHaveBeenCalledWith('profile-1', 'tenant-1');
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getByProfileWithEnrollments.mockResolvedValue(null);
      await controller.getByProfileWithEnrollments('p1', noTenantReq);
      expect(
        mockStudentsService.getByProfileWithEnrollments,
      ).toHaveBeenCalledWith('p1', '');
    });
  });

  describe('getStudentIdByProfile', () => {
    it('should call service with profileId and tenant_id', () => {
      mockStudentsService.getStudentIdByProfile.mockResolvedValue({ id: 's1' });
      controller.getStudentIdByProfile('profile-1', mockReq());
      expect(mockStudentsService.getStudentIdByProfile).toHaveBeenCalledWith(
        'profile-1',
        'tenant-1',
      );
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getStudentIdByProfile.mockResolvedValue(null);
      await controller.getStudentIdByProfile('p1', noTenantReq);
      expect(mockStudentsService.getStudentIdByProfile).toHaveBeenCalledWith(
        'p1',
        '',
      );
    });
  });

  // ========== BULK IMPORT ==========
  describe('bulkImportStudents', () => {
    it('should call service with students array, tenant_id, and user sub', () => {
      const dto = {
        students: [{ first_name: 'A' }, { first_name: 'B' }],
      } as any;
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      controller.bulkImportStudents(dto, req);
      expect(mockStudentsService.bulkImport).toHaveBeenCalledWith(
        dto.students,
        'tenant-1',
        'user-1',
      );
    });

    it('should default tenant_id to empty string when missing', () => {
      const dto = { students: [] } as any;
      const req = { user: { sub: 'user-1' } } as any;
      controller.bulkImportStudents(dto, req);
      expect(mockStudentsService.bulkImport).toHaveBeenCalledWith(
        [],
        '',
        'user-1',
      );
    });

    it('should propagate errors from bulkImport', async () => {
      mockStudentsService.bulkImport.mockRejectedValue(
        new Error('Too many records'),
      );
      const dto = { students: [] } as any;
      await expect(
        controller.bulkImportStudents(dto, {
          user: { sub: 'u1', tenant_id: 't1' },
        } as any),
      ).rejects.toThrow('Too many records');
    });
  });
});
