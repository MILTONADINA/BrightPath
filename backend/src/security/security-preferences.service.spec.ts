import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SecurityPreferencesService } from './security-preferences.service';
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
      // Verdict tenancy-p5 note 4: the empty-id guard now lives in tenantOf.
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('returns defaults when no row exists', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      prisma.user_security_preferences.findFirst.mockResolvedValue(null);
      const result = await service.getPreferences('u-1');
      expect(result.profile_visibility).toBe('school');
      expect(result.analytics_tracking_enabled).toBe(true);
    });

    it('reads only the caller’s own non-deleted row', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      prisma.user_security_preferences.findFirst.mockResolvedValue({
        two_factor_enabled: true,
        two_factor_method: 'authenticator',
        session_timeout_minutes: 15,
        profile_visibility: 'private',
        login_alerts_enabled: false,
      });
      const result = await service.getPreferences('u-1');
      expect(prisma.user_security_preferences.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'u-1', tenant_id: 't-1', deleted_at: null },
      });
      expect(result.two_factor_enabled).toBe(true);
      expect(result.two_factor_method).toBe('authenticator');
      expect(result.session_timeout_minutes).toBe(15);
      expect(result.profile_visibility).toBe('private');
      expect(result.login_alerts_enabled).toBe(false);
      // Unset column falls back to its default rather than undefined.
      expect(result.security_alerts_enabled).toBe(true);
    });

    it('never reads a preference row of another tenant (cross-tenant negative)', async () => {
      // The caller's identity is bound to t-1; a row the same identity left
      // in t-2 must not drive t-1's view.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      const rows = [
        {
          user_id: 'u-1',
          tenant_id: 't-2',
          deleted_at: null,
          two_factor_enabled: true,
        },
      ];
      prisma.user_security_preferences.findFirst.mockImplementation(
        async ({ where }: { where: Record<string, unknown> }) =>
          rows.find((row) =>
            Object.entries(where).every(
              ([key, value]) => (row as Record<string, unknown>)[key] === value,
            ),
          ) ?? null,
      );
      const result = await service.getPreferences('u-1');
      expect(result.two_factor_enabled).toBe(false);
    });

    it('returns defaults without a preference read when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      const result = await service.getPreferences('u-1');
      expect(result.two_factor_enabled).toBe(false);
      expect(prisma.user_security_preferences.findFirst).not.toHaveBeenCalled();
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
});
