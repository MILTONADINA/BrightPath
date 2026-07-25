import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import {
  SecurityPreferencesService,
  PREFERENCES_ENFORCEMENT,
} from './security-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityPreferencesService', () => {
  let service: SecurityPreferencesService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityPreferencesService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: jest.fn() },
            user_security_preferences: {
              findFirst: jest.fn(),
              upsert: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get(SecurityPreferencesService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getPreferences', () => {
    it('returns defaults for empty userId without a DB lookup', async () => {
      const result = await service.getPreferences('');
      expect(result.two_factor_enabled).toBe(false);
      expect(result.two_factor_method).toBe('sms');
      expect(result.session_timeout_minutes).toBe(30);
      expect(prisma.user_security_preferences.findFirst).not.toHaveBeenCalled();
    });

    it('returns defaults when no row exists', async () => {
      prisma.user_security_preferences.findFirst.mockResolvedValue(null);
      const result = await service.getPreferences('u-1');
      expect(result.profile_visibility).toBe('school');
      expect(result.analytics_tracking_enabled).toBe(true);
    });

    it('reads only the caller’s own non-deleted row', async () => {
      prisma.user_security_preferences.findFirst.mockResolvedValue({
        two_factor_enabled: true,
        two_factor_method: 'authenticator',
        session_timeout_minutes: 15,
        profile_visibility: 'private',
        login_alerts_enabled: false,
      });
      const result = await service.getPreferences('u-1');
      expect(prisma.user_security_preferences.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'u-1', deleted_at: null },
      });
      expect(result.two_factor_enabled).toBe(true);
      expect(result.two_factor_method).toBe('authenticator');
      expect(result.session_timeout_minutes).toBe(15);
      expect(result.profile_visibility).toBe('private');
      expect(result.login_alerts_enabled).toBe(false);
      // Unset column falls back to its default rather than undefined.
      expect(result.security_alerts_enabled).toBe(true);
    });
  });

  describe('updatePreferences', () => {
    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.updatePreferences('u-1', { two_factor_enabled: true }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.user_security_preferences.upsert).not.toHaveBeenCalled();
    });

    it('upserts scoped to user_id with tenant from the profile, clearing deleted_at', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      prisma.user_security_preferences.upsert.mockResolvedValue({
        two_factor_enabled: true,
        two_factor_method: 'email',
        data_sharing_enabled: true,
      });
      const result = await service.updatePreferences('u-1', {
        two_factor_enabled: true,
        two_factor_method: 'email',
        data_sharing_enabled: true,
      });
      const call = prisma.user_security_preferences.upsert.mock.calls[0][0];
      expect(call.where).toEqual({ user_id: 'u-1' });
      expect(call.update).toMatchObject({
        two_factor_enabled: true,
        two_factor_method: 'email',
        data_sharing_enabled: true,
        deleted_at: null,
      });
      expect(call.update.updated_at).toBeInstanceOf(Date);
      expect(call.create).toMatchObject({
        tenant_id: 't-1',
        user_id: 'u-1',
        two_factor_enabled: true,
      });
      expect(result.two_factor_enabled).toBe(true);
      expect(result.two_factor_method).toBe('email');
      expect(result.data_sharing_enabled).toBe(true);
    });

    it('never lets the computed enforcement block reach the upsert', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      prisma.user_security_preferences.upsert.mockResolvedValue({});
      await service.updatePreferences('u-1', {
        login_alerts_enabled: false,
        // a client replaying the GET body would include this computed field
        enforcement: { login_alerts: true },
      } as never);
      const call = prisma.user_security_preferences.upsert.mock.calls[0][0];
      expect(call.update).not.toHaveProperty('enforcement');
      expect(call.create).not.toHaveProperty('enforcement');
      expect(call.update.login_alerts_enabled).toBe(false);
    });
  });

  describe('enforcement honesty (security-enforcement.ts precedent)', () => {
    it('every response states which toggles the backend actually enforces', async () => {
      // Guard against a vacuous undefined===undefined pass if the constant is
      // ever removed: the enforcement block must actually exist.
      expect(PREFERENCES_ENFORCEMENT).toBeDefined();
      expect(PREFERENCES_ENFORCEMENT.notes.length).toBeGreaterThan(0);
      prisma.user_security_preferences.findFirst.mockResolvedValue({
        login_alerts_enabled: false,
      });
      const withRow = await service.getPreferences('u-1');
      expect(withRow.enforcement).toBe(PREFERENCES_ENFORCEMENT);

      const noUser = await service.getPreferences('');
      expect(noUser.enforcement).toBe(PREFERENCES_ENFORCEMENT);

      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      prisma.user_security_preferences.upsert.mockResolvedValue({});
      const updated = await service.updatePreferences('u-1', {
        security_alerts_enabled: false,
      });
      expect(updated.enforcement).toBe(PREFERENCES_ENFORCEMENT);
    });

    it('reports NO toggle as enforced until a real consumer exists (flip only with wiring)', () => {
      const { notes, ...flags } = PREFERENCES_ENFORCEMENT;
      // Every flag must be an explicit boolean false: nothing in the backend
      // reads these columns today (verified: no notification sender for
      // login/password/security alerts, no reader of profile_visibility or
      // data_sharing). If you flip one, wire the consumer in the same change.
      expect(Object.keys(flags).sort()).toEqual([
        'analytics_tracking',
        'auto_logout',
        'data_sharing',
        'login_alerts',
        'password_change_alerts',
        'profile_visibility',
        'security_alerts',
        'two_factor',
      ]);
      for (const value of Object.values(flags)) expect(value).toBe(false);
      expect(notes.length).toBeGreaterThanOrEqual(3);
      expect(notes.join(' ')).toMatch(/portal client/);
      expect(notes.join(' ')).toMatch(/Supabase Auth/);
    });
  });
});
