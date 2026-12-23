import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersPreferencesController } from './users-preferences.controller';
import { UsersAdminController } from './users-admin.controller';
import { UsersDeprovisionController } from './users-deprovision.controller';
import { UsersService } from './users.service';
import { UsersRolesService } from './users-roles.service';
import { UsersLocalePreferencesService } from './users-locale-preferences.service';
import { UsersAccessibilityPreferencesService } from './users-accessibility-preferences.service';
import { SecurityService } from '../security/security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ForbiddenException } from '@nestjs/common';

describe('UsersController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: UsersController &
    UsersPreferencesController &
    UsersAdminController;

  const mockUsersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    getProfile: jest.fn(),
    updateProfile: jest.fn(),
    getMustChangePassword: jest.fn(),
    updateForcedPassword: jest.fn(),
    clearMustChangePassword: jest.fn(),
  };

  const mockUsersRolesService = {
    getUserRoles: jest.fn(),
  };

  const mockLocaleService = {
    get: jest.fn(),
    update: jest.fn(),
  };

  const mockAccessibilityService = {
    get: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        UsersController,
        UsersPreferencesController,
        UsersAdminController,
        UsersDeprovisionController,
      ],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: UsersRolesService,
          useValue: mockUsersRolesService,
        },
        {
          provide: UsersLocalePreferencesService,
          useValue: mockLocaleService,
        },
        {
          provide: UsersAccessibilityPreferencesService,
          useValue: mockAccessibilityService,
        },
        {
          provide: SecurityService,
          useValue: {
            executeTerminateAllOtherSessions: jest.fn(),
            executeTerminateAllOtherSessionsByToken: jest.fn(),
            terminateAllSessions: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RecentReauthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<UsersController>(UsersController);
    const preferences = module.get<UsersPreferencesController>(
      UsersPreferencesController,
    );
    const admin = module.get<UsersAdminController>(UsersAdminController);
    const deprovision = module.get<UsersDeprovisionController>(
      UsersDeprovisionController,
    );
    controller = Object.assign(
      Object.create(null),
      base,
      preferences,
      admin,
    ) as any;
    // Bind methods from each sub-controller to their own instance for correct `this`
    for (const ctrl of [base, preferences, admin, deprovision]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('does not publish a general-purpose maximum-role score endpoint', () => {
    expect(controller).not.toHaveProperty('getMaxRoleLevel');
  });

  // The self-scoped me/* endpoints must skip the role gate (resolve the caller
  // via JWT sub) so university/TVET/support roles outside the school subset are
  // not 403-locked out of their own profile & settings.
  describe('self-scoped me/* endpoints skip the role gate', () => {
    it.each([
      'getMyProfile',
      'updateMyProfile',
      'updateMyConsents',
      'markOnboardingComplete',
      'getPasswordStatus',
      'markPasswordChanged',
    ])('%s carries SkipRoles metadata', (handler) => {
      const meta = Reflect.getMetadata(
        SKIP_ROLES_KEY,
        (UsersController.prototype as any)[handler],
      );
      expect(meta).toBe(true);
    });

    it.each([
      'getAccessibilityPreferences',
      'updateAccessibilityPreferences',
      'getLocalePreference',
      'updateLocalePreference',
    ])(
      'UsersPreferencesController.%s carries SkipRoles metadata',
      (handler) => {
        const meta = Reflect.getMetadata(
          SKIP_ROLES_KEY,
          (UsersPreferencesController.prototype as any)[handler],
        );
        expect(meta).toBe(true);
      },
    );
  });

  const mockUser = { sub: 'user-1', tenant_id: 'tenant-1' };
  const mockUserNoTenant = { sub: 'user-1' };

  describe('getMyProfile', () => {
    it('should call usersService.getProfile with user sub', async () => {
      mockUsersService.getProfile.mockResolvedValue({
        id: 'user-1',
        full_name: 'John',
      });
      const result = await controller.getMyProfile(mockUser);
      expect(mockUsersService.getProfile).toHaveBeenCalledWith('user-1');
      expect(result.full_name).toBe('John');
    });
  });

  describe('updateMyProfile', () => {
    it('should call usersService.updateProfile with user sub and data', async () => {
      mockUsersService.updateProfile.mockResolvedValue({
        id: 'user-1',
        full_name: 'Updated',
      });
      const result = await controller.updateMyProfile(mockUser, {
        full_name: 'Updated',
      } as any);
      expect(mockUsersService.updateProfile).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({ full_name: 'Updated' }),
      );
      expect(result.full_name).toBe('Updated');
    });
  });

  describe('updateMyConsents', () => {
    it('should call usersService.updateProfileConsents', async () => {
      mockUsersService.updateProfileConsents = jest.fn().mockResolvedValue({});
      await controller.updateMyConsents(mockUser, {
        consents: { marketing: true },
      } as any);
      expect(mockUsersService.updateProfileConsents).toHaveBeenCalledWith(
        'user-1',
        { marketing: true },
      );
    });
  });

  describe('markOnboardingComplete', () => {
    it('should call usersService.markOnboardingComplete', async () => {
      mockUsersService.markOnboardingComplete = jest
        .fn()
        .mockResolvedValue({ success: true });
      const result = await controller.markOnboardingComplete(mockUser);
      expect(mockUsersService.markOnboardingComplete).toHaveBeenCalledWith(
        'user-1',
      );
      expect(result).toEqual({ success: true });
    });
  });

  describe('getPasswordStatus', () => {
    it('returns the persisted must_change_password flag for the caller', async () => {
      mockUsersService.getMustChangePassword.mockResolvedValue(true);
      const result = await controller.getPasswordStatus(mockUser);
      expect(mockUsersService.getMustChangePassword).toHaveBeenCalledWith(
        'user-1',
      );
      expect(result).toEqual({ must_change_password: true });
    });

    it('defaults to false when the caller has no forced-change flag', async () => {
      mockUsersService.getMustChangePassword.mockResolvedValue(false);
      const result = await controller.getPasswordStatus(mockUser);
      expect(result).toEqual({ must_change_password: false });
    });
  });

  describe('markPasswordChanged', () => {
    // INV-SEC-058: the acknowledgement is valid only while a forced change is
    // pending. These cases exercise that path, so the flag is pending here; the
    // refusal when it is not pending is covered by users-password-changed.spec.ts.
    beforeEach(() => {
      mockUsersService.getMustChangePassword.mockResolvedValue(true);
    });

    it('rejects an empty acknowledgement without clearing the flag', async () => {
      const mockSecurity = (controller as any).securityService;

      await expect(
        controller.markPasswordChanged(mockUser, {} as any),
      ).rejects.toThrow('Password does not meet policy requirements');

      expect(mockUsersService.updateForcedPassword).not.toHaveBeenCalled();
      expect(mockUsersService.clearMustChangePassword).not.toHaveBeenCalled();
      expect(mockSecurity.terminateAllSessions).not.toHaveBeenCalled();
    });

    it('should validate password and end every other session in the fence, keeping the caller', async () => {
      const mockSecurity = jest.mocked(controller['securityService']);
      const result = await controller.markPasswordChanged(
        { ...mockUser, sessionId: 'current-jwt-session' },
        { newPassword: 'StrongP@ss1!' },
      );
      // Feature 05 decision 5: the fence itself keeps the caller's session
      // (bearer cutoff, tracked rows, BFF and provider sessions alike); no
      // second, after-the-fact termination runs.
      expect(mockUsersService.updateForcedPassword).toHaveBeenCalledWith(
        'user-1',
        'StrongP@ss1!',
        { sessionToken: 'current-jwt-session', bffSessionId: null },
      );
      expect(
        mockSecurity.executeTerminateAllOtherSessionsByToken,
      ).not.toHaveBeenCalled();
      // The id-keyed filter (a client row id) is never used either.
      expect(
        mockSecurity.executeTerminateAllOtherSessions,
      ).not.toHaveBeenCalled();
      expect(mockSecurity.terminateAllSessions).not.toHaveBeenCalled();
      expect(mockUsersService.clearMustChangePassword).toHaveBeenCalledWith(
        'user-1',
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException for weak password without clearing the flag', async () => {
      await expect(
        controller.markPasswordChanged(mockUser, { newPassword: 'short' }),
      ).rejects.toThrow('Password does not meet policy requirements');
      expect(mockUsersService.updateForcedPassword).not.toHaveBeenCalled();
      expect(mockUsersService.clearMustChangePassword).not.toHaveBeenCalled();
    });

    it('keeps the forced-change flag when the Auth password update fails', async () => {
      const mockSecurity = (controller as any).securityService;
      mockUsersService.updateForcedPassword.mockRejectedValueOnce(
        new Error('auth unavailable'),
      );

      await expect(
        controller.markPasswordChanged(mockUser, {
          newPassword: 'StrongP@ss1!',
        }),
      ).rejects.toThrow('auth unavailable');

      expect(mockSecurity.terminateAllSessions).not.toHaveBeenCalled();
      expect(mockUsersService.clearMustChangePassword).not.toHaveBeenCalled();
    });

    // Rotating a password must end every OTHER device, never the one the user
    // is currently using. While user_sessions was unwritten this branch was a
    // harmless no-op; now that sessions are tracked and SupabaseStrategy rejects
    // revoked ones, blanket-terminating signs the user out the instant they set
    // a new password.
    // The JWT claim is a session_token value, NOT a user_sessions row id. The
    // previous version of this test asserted only that the id-keyed method was
    // CALLED with 'jwt-sess-9' — it could not detect that the identifier was the
    // wrong KIND, and the code it green-lit deactivated the caller's own row
    // (id: { not: <a token> } excludes nothing), signing the user out on every
    // password change. The portal's only call sends no body, so that was the
    // path every real user took.
    it('keeps the session named by the JWT session_id claim, never a row id', async () => {
      await controller.markPasswordChanged(
        { ...mockUser, sessionId: 'jwt-sess-9' },
        { newPassword: 'StrongP@ss1!' },
      );
      expect(mockUsersService.updateForcedPassword).toHaveBeenCalledWith(
        'user-1',
        'StrongP@ss1!',
        { sessionToken: 'jwt-sess-9', bffSessionId: null },
      );
    });

    it('cannot preserve a caller-selected same-user session row', async () => {
      const mockSecurity = jest.mocked(controller['securityService']);
      await controller.markPasswordChanged(
        { ...mockUser, sessionId: 'jwt-sess-9' },
        {
          newPassword: 'StrongP@ss1!',
          currentSessionId: 'row-uuid-1',
        } as any,
      );
      // The body's row id is ignored: only the verified claim is kept.
      expect(mockUsersService.updateForcedPassword).toHaveBeenCalledWith(
        'user-1',
        'StrongP@ss1!',
        { sessionToken: 'jwt-sess-9', bffSessionId: null },
      );
      expect(
        mockSecurity.executeTerminateAllOtherSessions,
      ).not.toHaveBeenCalled();
      expect(
        mockSecurity.executeTerminateAllOtherSessionsByToken,
      ).not.toHaveBeenCalled();
    });

    it('keeps nothing when no session id is available at all', async () => {
      await controller.markPasswordChanged(
        { ...mockUser, sessionId: null },
        { newPassword: 'StrongP@ss1!' },
      );
      // No proven session: the fence ends every session of the identity.
      expect(mockUsersService.updateForcedPassword).toHaveBeenCalledWith(
        'user-1',
        'StrongP@ss1!',
        undefined,
      );
    });
  });

  describe('getProfilesWithRoles', () => {
    it('should call usersService.getProfilesWithRoles with tenant_id', async () => {
      mockUsersService.getProfilesWithRoles = jest.fn().mockResolvedValue([]);
      const scope = { tenantWide: false, organizationIds: ['school-a'] };
      const result = await controller.getProfilesWithRoles(mockUser, {
        organizationScope: scope,
      } as never);
      expect(mockUsersService.getProfilesWithRoles).toHaveBeenCalledWith(
        'tenant-1',
        scope,
      );
      expect(result).toEqual([]);
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      await expect(
        controller.getProfilesWithRoles(mockUserNoTenant as any),
      ).rejects.toThrow('Tenant ID not found');
    });
  });

  describe('getUserRoles', () => {
    it('delegates the self path id + caller tenant to the self-only service', async () => {
      const roles = [{ role: 'teacher', tenant_id: 'tenant-1', is_hod: false }];
      mockUsersRolesService.getUserRoles.mockResolvedValue(roles);
      const result = await controller.getUserRoles('user-1', {
        sub: 'user-1',
        tenant_id: 'tenant-1',
      } as any);
      expect(mockUsersRolesService.getUserRoles).toHaveBeenCalledWith(
        'user-1',
        'user-1',
        'tenant-1',
      );
      expect(result).toEqual(roles);
    });
  });

  describe('getAccessibilityPreferences', () => {
    it('delegates to the accessibility service keyed on the caller sub', async () => {
      const prefs = {
        high_contrast: false,
        reduce_motion: false,
        large_text: false,
        screen_reader_optimized: false,
      };
      mockAccessibilityService.get.mockResolvedValue(prefs);
      const result = await controller.getAccessibilityPreferences(mockUser);
      expect(mockAccessibilityService.get).toHaveBeenCalledWith('user-1');
      expect(result).toEqual(prefs);
    });
  });

  describe('updateAccessibilityPreferences', () => {
    it('delegates the persist to the accessibility service (sub + dto)', async () => {
      mockAccessibilityService.update.mockResolvedValue({
        high_contrast: true,
        reduce_motion: false,
        large_text: false,
        screen_reader_optimized: false,
      });
      const dto = { high_contrast: true } as any;
      const result = await controller.updateAccessibilityPreferences(
        mockUser,
        dto,
      );
      expect(mockAccessibilityService.update).toHaveBeenCalledWith(
        'user-1',
        dto,
      );
      expect(result.high_contrast).toBe(true);
    });
  });

  describe('create', () => {
    // F21 O-21-2 (DECIDED 2026-10-09): POST /users is a role-string account
    // path, denied before any read or write; accounts are created only by
    // accepting an identity invitation (FR-019).
    it('refuses with RELEASE.OPERATION.DISABLED and never reaches the service', () => {
      let refusal: unknown;
      try {
        controller.create();
      } catch (error) {
        refusal = error;
      }
      expect(refusal).toBeInstanceOf(DomainException);
      expect((refusal as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
      expect((refusal as DomainException).getStatus()).toBe(404);
      expect(mockUsersService.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should call usersService.findAll with tenant_id', () => {
      mockUsersService.findAll.mockResolvedValue([]);
      controller.findAll(mockUser);
      expect(mockUsersService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        undefined,
      );
    });
  });

  describe('findOne', () => {
    it('should call usersService.findOne with tenant_id and id', () => {
      mockUsersService.findOne.mockResolvedValue({ id: 'user-2' });
      controller.findOne(mockUser, 'user-2');
      expect(mockUsersService.findOne).toHaveBeenCalledWith(
        'tenant-1',
        'user-2',
        undefined,
      );
    });

    it('threads the route-authorizing organization scope to the target read', () => {
      const scope = { tenantWide: false, organizationIds: ['school-a'] };
      controller.findOne(mockUser, 'user-2', {
        organizationScope: scope,
      } as any);
      expect(mockUsersService.findOne).toHaveBeenCalledWith(
        'tenant-1',
        'user-2',
        scope,
      );
    });
  });

  describe('getLocalePreference', () => {
    it('delegates to the locale service with caller sub and target id', async () => {
      mockLocaleService.get.mockResolvedValue({
        locale: 'en',
        timezone: 'Africa/Nairobi',
      });
      const result = await controller.getLocalePreference(mockUser, 'user-1');
      expect(mockLocaleService.get).toHaveBeenCalledWith('user-1', 'user-1');
      expect(result).toEqual({ locale: 'en', timezone: 'Africa/Nairobi' });
    });
  });

  describe('updateLocalePreference', () => {
    it('delegates to the locale service with caller sub, id and dto', async () => {
      mockLocaleService.update.mockResolvedValue({ locale: 'fr' });
      const result = await controller.updateLocalePreference(
        mockUser,
        'user-1',
        {
          locale: 'fr',
        },
      );
      expect(mockLocaleService.update).toHaveBeenCalledWith(
        'user-1',
        'user-1',
        {
          locale: 'fr',
        },
      );
      expect(result).toEqual({ locale: 'fr' });
    });
  });

  describe('update', () => {
    it('should call usersService.update with tenant_id, id, and data', () => {
      mockUsersService.update.mockResolvedValue({
        id: 'user-2',
        full_name: 'Updated',
      });
      controller.update(mockUser, 'user-2', { full_name: 'Updated' } as any);
      expect(mockUsersService.update).toHaveBeenCalledWith(
        'tenant-1',
        'user-2',
        expect.any(Object),
        undefined,
      );
    });
  });

  describe('remove', () => {
    it('should call usersService.remove with tenant, target, and actor ids', () => {
      mockUsersService.remove.mockResolvedValue({ deleted: true });
      controller.remove(mockUser, 'user-2');
      expect(mockUsersService.remove).toHaveBeenCalledWith(
        'tenant-1',
        'user-2',
        'user-1',
        undefined,
      );
    });
  });

  // ========== FALSY IDENTITY CLAIMS ==========

  describe('self-scoped me/* handlers key the service call on the JWT sub only', () => {
    const emptyClaims = { sub: '', tenant_id: '' };

    it('getMyProfile forwards exactly the (empty) sub and substitutes no other identity', async () => {
      mockUsersService.getProfile.mockResolvedValue(null);
      await expect(controller.getMyProfile(emptyClaims)).resolves.toBeNull();
      expect(mockUsersService.getProfile).toHaveBeenCalledTimes(1);
      expect(mockUsersService.getProfile).toHaveBeenCalledWith('');
    });

    it('updateMyProfile forwards exactly the (empty) sub and the body', async () => {
      const body = { full_name: 'Ada' };
      mockUsersService.updateProfile.mockResolvedValue({ id: '' });
      await expect(
        controller.updateMyProfile(emptyClaims, body),
      ).resolves.toEqual({ id: '' });
      expect(mockUsersService.updateProfile).toHaveBeenCalledWith('', body);
    });

    it('updateMyConsents forwards exactly the (empty) sub and the consents object', async () => {
      const updateProfileConsents = jest.fn().mockResolvedValue({ id: '' });
      Object.assign(mockUsersService, { updateProfileConsents });
      const consents = { marketing: false };
      await controller.updateMyConsents(emptyClaims, { consents });
      expect(updateProfileConsents).toHaveBeenCalledWith('', consents);
    });

    it('markOnboardingComplete forwards exactly the (empty) sub', async () => {
      const markOnboardingComplete = jest.fn().mockResolvedValue({ id: '' });
      Object.assign(mockUsersService, { markOnboardingComplete });
      await controller.markOnboardingComplete(emptyClaims);
      expect(markOnboardingComplete).toHaveBeenCalledWith('');
    });
  });

  describe('tenant-scoped admin handlers refuse a falsy tenant before any service call', () => {
    const noTenant = { sub: '', tenant_id: '' };
    const target = '00000000-0000-0000-0000-000000000001';

    it('create is disabled regardless of identity', () => {
      expect(() => controller.create()).toThrow(DomainException);
      for (const fn of Object.values(mockUsersService)) {
        expect(fn).not.toHaveBeenCalled();
      }
    });

    it.each([
      ['findAll', () => controller.findAll(noTenant), mockUsersService.findAll],
      [
        'findOne',
        () => controller.findOne(noTenant, target),
        mockUsersService.findOne,
      ],
      [
        'update',
        () => controller.update(noTenant, target, {}),
        mockUsersService.update,
      ],
      [
        'remove',
        () => controller.remove(noTenant, target),
        mockUsersService.remove,
      ],
    ])(
      '%s throws ForbiddenException(Tenant context required)',
      (_n, call, svc) => {
        expect(call).toThrow(ForbiddenException);
        expect(call).toThrow('Tenant context required');
        expect(svc).not.toHaveBeenCalled();
      },
    );
  });

  describe('updateAccessibility: forwards every supplied flag to the service', () => {
    it('passes the full dto through to the persistence service', async () => {
      const dto = {
        high_contrast: true,
        reduce_motion: true,
        large_text: true,
        screen_reader_optimized: true,
      };
      mockAccessibilityService.update.mockResolvedValue(dto);
      const result = await controller.updateAccessibilityPreferences(
        { sub: 'u1' } as any,
        dto as any,
      );
      expect(mockAccessibilityService.update).toHaveBeenCalledWith('u1', dto);
      expect(result).toEqual(dto);
    });
  });

  it.each([
    'getMyProfile',
    'updateMyProfile',
    'updateMyConsents',
    'markOnboardingComplete',
  ] as const)(
    '%s — legacy nested principal forwards no substituted actor',
    async (method) => {
      const result = { id: 'result-1' };
      const updateProfileConsents = jest.fn();
      const markOnboardingComplete = jest.fn();
      Object.assign(mockUsersService, {
        updateProfileConsents,
        markOnboardingComplete,
      });
      const delegate = {
        getMyProfile: mockUsersService.getProfile,
        updateMyProfile: mockUsersService.updateProfile,
        updateMyConsents: updateProfileConsents,
        markOnboardingComplete,
      }[method];
      delegate.mockResolvedValueOnce(result);
      const principal = {
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      };
      const args =
        method === 'updateMyProfile' || method === 'updateMyConsents'
          ? [principal, {}]
          : [principal];

      await expect(
        Reflect.apply(controller[method], controller, args),
      ).resolves.toEqual(result);
      expect(delegate).toHaveBeenCalledTimes(1);
      if (method === 'updateMyProfile') {
        expect(delegate).toHaveBeenCalledWith(undefined, {});
      } else if (method === 'updateMyConsents') {
        expect(delegate).toHaveBeenCalledWith(undefined, undefined);
      } else {
        expect(delegate).toHaveBeenCalledWith(undefined);
      }
    },
  );

  it('updateAccessibility — null high_contrast is forwarded unchanged and returns the persisted value', async () => {
    const dto = { high_contrast: null };
    mockAccessibilityService.update.mockResolvedValueOnce({
      high_contrast: false,
    });

    await expect(
      Reflect.apply(controller.updateAccessibilityPreferences, controller, [
        { sub: 'u1' },
        dto,
      ]),
    ).resolves.toEqual({ high_contrast: false });
    expect(mockAccessibilityService.update).toHaveBeenCalledWith('u1', dto);
  });
});
