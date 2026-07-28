import {
  DEFAULT_LOCKOUT_POLICY,
  resolveLockoutPolicy,
} from './lockout-policy.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * max_login_attempts / lockout_duration_minutes were writable through
 * POST /security/settings and echoed back by GET, so a school's compliance
 * screen presented its configured policy as active — while the lockout code
 * used hardcoded 5/15/30 constants and never read either column.
 */
describe('resolveLockoutPolicy', () => {
  const make = (over: Record<string, unknown> = {}) =>
    ({
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      tenant_security_settings: { findUnique: jest.fn() },
      ...over,
    }) as unknown as PrismaService;

  it('uses the tenant’s configured attempts and duration', async () => {
    const prisma = make();
    (
      prisma as unknown as {
        tenant_security_settings: { findUnique: jest.Mock };
      }
    ).tenant_security_settings.findUnique.mockResolvedValue({
      max_login_attempts: 3,
      lockout_duration_minutes: 60,
    });

    await expect(resolveLockoutPolicy(prisma, 'u1')).resolves.toEqual({
      maxFailedAttempts: 3,
      windowMinutes: 60,
      autoUnlockMinutes: 60,
    });
  });

  it('falls back to the defaults when the tenant has no settings row', async () => {
    const prisma = make();
    (
      prisma as unknown as {
        tenant_security_settings: { findUnique: jest.Mock };
      }
    ).tenant_security_settings.findUnique.mockResolvedValue(null);

    await expect(resolveLockoutPolicy(prisma, 'u1')).resolves.toEqual(
      DEFAULT_LOCKOUT_POLICY,
    );
  });

  it('falls back for a principal with no tenant', async () => {
    const prisma = make({
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: null }),
      },
    });
    await expect(resolveLockoutPolicy(prisma, 'u1')).resolves.toEqual(
      DEFAULT_LOCKOUT_POLICY,
    );
  });

  // An admin typo must not become a self-inflicted denial of service: 0 would
  // lock every account on its first failed login.
  it('clamps a zero/negative attempt count away from instant lockout', async () => {
    const prisma = make();
    (
      prisma as unknown as {
        tenant_security_settings: { findUnique: jest.Mock };
      }
    ).tenant_security_settings.findUnique.mockResolvedValue({
      max_login_attempts: 0,
      lockout_duration_minutes: -5,
    });

    const policy = await resolveLockoutPolicy(prisma, 'u1');
    expect(policy.maxFailedAttempts).toBeGreaterThanOrEqual(1);
    expect(policy.autoUnlockMinutes).toBeGreaterThanOrEqual(1);
  });

  it('clamps an absurd duration to at most 24h', async () => {
    const prisma = make();
    (
      prisma as unknown as {
        tenant_security_settings: { findUnique: jest.Mock };
      }
    ).tenant_security_settings.findUnique.mockResolvedValue({
      max_login_attempts: 5,
      lockout_duration_minutes: 999_999,
    });

    const policy = await resolveLockoutPolicy(prisma, 'u1');
    expect(policy.autoUnlockMinutes).toBe(24 * 60);
  });

  // Losing the lockout check is the failure mode that matters, so a settings
  // lookup error must degrade to the defaults, never to "no policy".
  it('degrades to the defaults instead of throwing when the lookup fails', async () => {
    const prisma = make({
      profiles: {
        findUnique: jest.fn().mockRejectedValue(new Error('db down')),
      },
    });
    await expect(resolveLockoutPolicy(prisma, 'u1')).resolves.toEqual(
      DEFAULT_LOCKOUT_POLICY,
    );
  });
});
