import { Test, TestingModule } from '@nestjs/testing';
import { SecuritySettingsService } from './security-settings.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecuritySettingsService', () => {
  let service: SecuritySettingsService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecuritySettingsService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: jest.fn() },
            tenant_security_settings: { findUnique: jest.fn() },
            user_sessions: { findFirst: jest.fn() },
          },
        },
      ],
    }).compile();

    service = module.get(SecuritySettingsService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });

  describe('getSettings', () => {
    it('returns defaults for empty userId without DB lookup', async () => {
      const result = await service.getSettings('');
      expect(result.session_timeout_minutes).toBe(60);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('returns defaults when caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const result = await service.getSettings('u-1');
      expect(result.ip_whitelist_enabled).toBe(false);
      expect(result.require_mfa).toBe(false);
    });

    it('returns defaults when no settings row exists', async () => {
      withTenant();
      prisma.tenant_security_settings.findUnique.mockResolvedValue(null);
      const result = await service.getSettings('u-1');
      expect(result.password_min_length).toBe(8);
    });

    it('maps a settings row and derives ip_whitelist_enabled', async () => {
      withTenant();
      prisma.tenant_security_settings.findUnique.mockResolvedValue({
        require_mfa: true,
        session_timeout_minutes: 30,
        password_min_length: 12,
        password_require_special: false,
        max_login_attempts: 3,
        lockout_duration_minutes: 20,
        ip_whitelist: ['1.2.3.4'],
      });
      const result = await service.getSettings('u-1');
      expect(result).toEqual({
        require_mfa: true,
        session_timeout_minutes: 30,
        password_min_length: 12,
        password_require_special: false,
        max_login_attempts: 3,
        lockout_duration_minutes: 20,
        ip_whitelist_enabled: true,
      });
    });

    it('falls back to defaults for null columns and empty whitelist', async () => {
      withTenant();
      prisma.tenant_security_settings.findUnique.mockResolvedValue({
        require_mfa: null,
        session_timeout_minutes: null,
        password_min_length: null,
        password_require_special: null,
        max_login_attempts: null,
        lockout_duration_minutes: null,
        ip_whitelist: null,
      });
      const result = await service.getSettings('u-1');
      expect(result).toEqual({
        require_mfa: false,
        session_timeout_minutes: 60,
        password_min_length: 8,
        password_require_special: true,
        max_login_attempts: 5,
        lockout_duration_minutes: 15,
        ip_whitelist_enabled: false,
      });
    });
  });

  describe('getCurrentSession', () => {
    it('returns null for empty userId', async () => {
      expect(await service.getCurrentSession('')).toBeNull();
      expect(prisma.user_sessions.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when no active session', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue(null);
      expect(await service.getCurrentSession('u-1')).toBeNull();
    });

    it('maps an active session to the AuthSession shape', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue({
        id: 's-1',
        user_id: 'u-1',
        tenant_id: 't-1',
        session_token: 'tok',
        expires_at: new Date('2026-12-31T00:00:00Z'),
        created_at: new Date('2026-01-01T00:00:00Z'),
      });
      const result = await service.getCurrentSession('u-1');
      expect(result).toEqual({
        id: 's-1',
        user_id: 'u-1',
        tenant_id: 't-1',
        access_token: 'tok',
        expires_at: '2026-12-31T00:00:00.000Z',
        created_at: '2026-01-01T00:00:00.000Z',
      });
    });

    it('defaults tenant_id and created_at when null', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue({
        id: 's-2',
        user_id: 'u-1',
        tenant_id: null,
        session_token: 'tok',
        expires_at: new Date('2026-12-31T00:00:00Z'),
        created_at: null,
      });
      const result = await service.getCurrentSession('u-1');
      expect(result?.tenant_id).toBe('');
      expect(typeof result?.created_at).toBe('string');
    });
  });
});
