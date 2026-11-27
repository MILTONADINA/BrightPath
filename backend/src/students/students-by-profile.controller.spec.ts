import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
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
    authorizedRoles: string[] = userRoles,
  ) =>
    ({
      user: { sub, tenant_id: tenantId },
      userRoles,
      authorizedRoles,
    }) as any;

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

  it('forwards only route-authorized roles to all relationship guards', () => {
    const req = mockReq(
      'parent-1',
      'tenant-1',
      ['parent', 'security'],
      ['parent'],
    );

    controller.getByProfile('profile-1', req);
    controller.getByProfileWithEnrollments('profile-1', req);
    controller.getStudentIdByProfile('profile-1', req);

    for (const call of [
      mockStudentsService.getByProfile,
      mockStudentsService.getByProfileWithEnrollments,
      mockStudentsService.getStudentIdByProfile,
    ]) {
      expect(call).toHaveBeenCalledWith('profile-1', 'tenant-1', {
        userId: 'parent-1',
        roles: ['parent'],
      });
    }
  });

  it.each([
    ['getByProfile'],
    ['getByProfileWithEnrollments'],
    ['getStudentIdByProfile'],
  ] as const)(
    '%s: a request with no identity is a 401, never a query with an empty user id',
    (method) => {
      const anonymous = { user: { tenant_id: 'tenant-1' } } as never;
      expect(() => controller[method]('profile-1', anonymous)).toThrow(
        UnauthorizedException,
      );
      expect(mockStudentsService[method]).not.toHaveBeenCalled();
    },
  );

  describe('published responses', () => {
    it.each([
      ['getByProfile'],
      ['getByProfileWithEnrollments'],
      ['getStudentIdByProfile'],
    ] as const)(
      '%s documents the 200 (null when none), 400, 401 and 403',
      (name) => {
        const responses = Reflect.getMetadata(
          'swagger/apiResponse',
          StudentsByProfileController.prototype[name],
        );
        expect(Object.keys(responses).sort()).toEqual([
          '200',
          '400',
          '401',
          '403',
        ]);
        expect(responses['200'].description).toMatch(/null/);
      },
    );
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

    it('refuses a caller with no tenant_id before any service call', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.getByProfile('p1', noTenantReq),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockStudentsService.getByProfile).not.toHaveBeenCalled();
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

    it('refuses a caller with no tenant_id before any service call', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.getByProfileWithEnrollments('p1', noTenantReq),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockStudentsService.getByProfileWithEnrollments,
      ).not.toHaveBeenCalled();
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

    it('refuses a caller with no tenant_id before any service call', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.getStudentIdByProfile('p1', noTenantReq),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockStudentsService.getStudentIdByProfile).not.toHaveBeenCalled();
    });
  });

  it('should refuse with 403 and not call the service when no tenant_id', () => {
    mockStudentsService.getByProfile.mockClear();
    expect(() => controller.getByProfile('p1', noTenantReq)).toThrow(
      ForbiddenException,
    );
    expect(mockStudentsService.getByProfile).not.toHaveBeenCalled();
  });

  it('should refuse with 403 and not call the service when no tenant_id', () => {
    mockStudentsService.getByProfileWithEnrollments.mockClear();
    expect(() =>
      controller.getByProfileWithEnrollments('p1', noTenantReq),
    ).toThrow(ForbiddenException);
    expect(
      mockStudentsService.getByProfileWithEnrollments,
    ).not.toHaveBeenCalled();
  });

  it('should refuse with 403 and not call the service when no tenant_id', () => {
    mockStudentsService.getStudentIdByProfile.mockClear();
    expect(() => controller.getStudentIdByProfile('p1', noTenantReq)).toThrow(
      ForbiddenException,
    );
    expect(mockStudentsService.getStudentIdByProfile).not.toHaveBeenCalled();
  });
});
