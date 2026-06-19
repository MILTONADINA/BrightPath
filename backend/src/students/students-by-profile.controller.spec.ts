import { Test, TestingModule } from '@nestjs/testing';
import { StudentsByProfileController } from './students-by-profile.controller';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('StudentsByProfileController', () => {
  let controller: StudentsByProfileController;

  const mockStudentsService = {
    getByProfile: jest.fn(),
    getByProfileWithEnrollments: jest.fn(),
    getStudentIdByProfile: jest.fn(),
  };

  const mockReq = (
    sub = 'user-1',
    tenantId = 'tenant-1',
    userRoles: string[] = ['admin'],
  ) => ({ user: { sub, tenant_id: tenantId }, userRoles }) as any;

  const noTenantReq = { user: { sub: 'u1' }, userRoles: ['admin'] } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsByProfileController],
      providers: [{ provide: StudentsService, useValue: mockStudentsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StudentsByProfileController>(
      StudentsByProfileController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('@Roles metadata', () => {
    it('getByProfile allows STUDENT (own-profile read) plus ADMIN/TEACHER/PARENT', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        StudentsByProfileController.prototype.getByProfile,
      );
      expect(roles).toEqual(
        expect.arrayContaining([
          UserRole.ADMIN,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.STUDENT,
        ]),
      );
    });

    it('getByProfileWithEnrollments allows STUDENT', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        StudentsByProfileController.prototype.getByProfileWithEnrollments,
      );
      expect(roles).toContain(UserRole.STUDENT);
    });

    it('getStudentIdByProfile allows STUDENT', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        StudentsByProfileController.prototype.getStudentIdByProfile,
      );
      expect(roles).toContain(UserRole.STUDENT);
    });
  });

  describe('getByProfile', () => {
    it('should call service with profileId, tenant_id and caller context', () => {
      mockStudentsService.getByProfile.mockResolvedValue({ id: 's1' });
      controller.getByProfile(
        'profile-1',
        mockReq('user-1', 'tenant-1', ['parent']),
      );
      expect(mockStudentsService.getByProfile).toHaveBeenCalledWith(
        'profile-1',
        'tenant-1',
        { userId: 'user-1', roles: ['parent'] },
      );
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getByProfile.mockResolvedValue(null);
      await controller.getByProfile('p1', noTenantReq);
      expect(mockStudentsService.getByProfile).toHaveBeenCalledWith('p1', '', {
        userId: 'u1',
        roles: ['admin'],
      });
    });
  });

  describe('getByProfileWithEnrollments', () => {
    it('should call service with profileId, tenant_id and caller context', () => {
      mockStudentsService.getByProfileWithEnrollments.mockResolvedValue({
        id: 's1',
        enrollments: [],
      });
      controller.getByProfileWithEnrollments(
        'profile-1',
        mockReq('user-1', 'tenant-1', ['parent']),
      );
      expect(
        mockStudentsService.getByProfileWithEnrollments,
      ).toHaveBeenCalledWith('profile-1', 'tenant-1', {
        userId: 'user-1',
        roles: ['parent'],
      });
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getByProfileWithEnrollments.mockResolvedValue(null);
      await controller.getByProfileWithEnrollments('p1', noTenantReq);
      expect(
        mockStudentsService.getByProfileWithEnrollments,
      ).toHaveBeenCalledWith('p1', '', { userId: 'u1', roles: ['admin'] });
    });
  });

  describe('getStudentIdByProfile', () => {
    it('should call service with profileId, tenant_id and caller context', () => {
      mockStudentsService.getStudentIdByProfile.mockResolvedValue({ id: 's1' });
      controller.getStudentIdByProfile('profile-1', mockReq());
      // The caller context MUST be forwarded so enforceParentChildAccess runs
      // (the guard is a no-op when caller is undefined).
      expect(mockStudentsService.getStudentIdByProfile).toHaveBeenCalledWith(
        'profile-1',
        'tenant-1',
        { userId: 'user-1', roles: ['admin'] },
      );
    });

    it('should fall back to empty string when no tenant_id', async () => {
      mockStudentsService.getStudentIdByProfile.mockResolvedValue(null);
      await controller.getStudentIdByProfile('p1', noTenantReq);
      expect(mockStudentsService.getStudentIdByProfile).toHaveBeenCalledWith(
        'p1',
        '',
        { userId: 'u1', roles: ['admin'] },
      );
    });
  });
});
