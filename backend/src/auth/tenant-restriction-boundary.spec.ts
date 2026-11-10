import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantRestrictionGuard } from './tenant-restriction-boundary.guard';
import { ALLOW_DURING_TENANT_RESTRICTION_KEY } from './allow-during-tenant-restriction.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import * as resolver from '../common/guards/subscription-tenant-resolver';
import { SecurityController } from '../security/security.controller';
import { Security2faController } from '../security/security-2fa.controller';
import { SecurityMfaController } from '../security/security-mfa.controller';
import { UsersController } from '../users/users.controller';
import { assertTenantNotRestricted } from './tenant-active.guard';
import { PrismaService } from '../prisma/prisma.service';

/**
 * feature-36 FR-023 (BP-TENANT-RESTRICT-001): at the boundary, new dependent
 * effects of a restricted tenant stop while the retained security, rights and
 * recovery routes stay available, and nothing is deleted.
 */
describe('FR-023 BP-TENANT-RESTRICT-001 tenant restriction boundary', () => {
  const TENANT = 'tenant-restricted-1';
  const USER = 'staff-user-1';
  let reflector: Reflector;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenant_restriction_transitions: { findFirst: jest.Mock };
  };
  let guard: TenantRestrictionGuard;

  const context = (
    opts: { allow?: boolean; isPublic?: boolean } = {},
  ): ExecutionContext => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key: string) => {
        if (key === ALLOW_DURING_TENANT_RESTRICTION_KEY)
          return opts.allow ?? false;
        if (key === IS_PUBLIC_KEY) return opts.isPublic ?? false;
        return false;
      });
    const request = { headers: { authorization: 'Bearer x' } };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext;
  };

  const restrictedNow = (operation: string | null) => {
    prisma.tenant_restriction_transitions.findFirst.mockResolvedValue(
      operation === null ? null : { operation },
    );
  };

  beforeEach(() => {
    reflector = new Reflector();
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      tenant_restriction_transitions: { findFirst: jest.fn() },
    };
    guard = new TenantRestrictionGuard(reflector, prisma as never);
    jest.spyOn(resolver, 'resolveAuthenticatedPrincipal').mockResolvedValue({
      status: 'verified',
      userId: USER,
      sessionId: null,
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('FR-023 denies a dependent operation of a restricted tenant with TENANT.RESTRICTED', async () => {
    restrictedNow('tenant.restrict');
    const attempt = guard.canActivate(context());
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(context())).rejects.toMatchObject({
      response: { code: 'TENANT.RESTRICTED' },
    });
  });

  it('FR-023 admits a dependent operation again once the restriction is lifted', async () => {
    restrictedNow('tenant.restrict.lift');
    await expect(guard.canActivate(context())).resolves.toBe(true);
  });

  it('FR-023 admits a tenant with no restriction transition on record', async () => {
    restrictedNow(null);
    await expect(guard.canActivate(context())).resolves.toBe(true);
  });

  it('FR-023 keeps the retained paths open while the tenant is restricted (@AllowDuringTenantRestriction)', async () => {
    restrictedNow('tenant.restrict');
    await expect(guard.canActivate(context({ allow: true }))).resolves.toBe(
      true,
    );
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('FR-023 keeps @Public routes open while the tenant is restricted', async () => {
    restrictedNow('tenant.restrict');
    await expect(guard.canActivate(context({ isPublic: true }))).resolves.toBe(
      true,
    );
  });

  it('FR-023 never restricts a platform admin who carries no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(
      prisma.tenant_restriction_transitions.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('FR-023 fails closed with 503 when the restriction state cannot be read', async () => {
    prisma.tenant_restriction_transitions.findFirst.mockRejectedValue(
      new Error('db down'),
    );
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('FR-023 fails closed with 503 when the profile tenant cannot be read', async () => {
    prisma.profiles.findUnique.mockRejectedValue(new Error('db down'));
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('FR-023 refuses a bearer token that cannot be verified', async () => {
    jest
      .spyOn(resolver, 'resolveAuthenticatedPrincipal')
      .mockResolvedValue({ status: 'unverifiable' });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('FR-023 leaves a caller with no principal to the controller auth guard', async () => {
    jest
      .spyOn(resolver, 'resolveAuthenticatedPrincipal')
      .mockResolvedValue({ status: 'absent' });
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('FR-023 refuses an impersonated effective tenant that is restricted', async () => {
    const impersonationPrisma = {
      tenant_restriction_transitions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ operation: 'tenant.restrict' }),
      },
    } as unknown as PrismaService;
    await expect(
      assertTenantNotRestricted(impersonationPrisma, TENANT, new Date()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe('retained routes carry the exemption on the real controllers', () => {
    const exempt = (target: object, method: string) =>
      Reflect.getMetadata(
        ALLOW_DURING_TENANT_RESTRICTION_KEY,
        (target as Record<string, unknown>)[method] as object,
      ) === true;

    it('FR-023 sign-out (sessions/me/terminate-all) stays reachable', () => {
      expect(
        exempt(SecurityController.prototype, 'terminateAllMySessions'),
      ).toBe(true);
    });

    it('FR-023 forced password acknowledgement stays reachable', () => {
      expect(exempt(UsersController.prototype, 'markPasswordChanged')).toBe(
        true,
      );
    });

    it('FR-023 2FA status and verify stay reachable', () => {
      expect(exempt(Security2faController.prototype, 'status')).toBe(true);
      expect(exempt(Security2faController.prototype, 'verify')).toBe(true);
    });

    it('FR-023 MFA verification stays reachable', () => {
      expect(exempt(SecurityMfaController.prototype, 'verifyMfa')).toBe(true);
    });

    it('FR-023 a non-retained security route is NOT exempt (2FA enable stays gated)', () => {
      expect(exempt(Security2faController.prototype, 'enable')).toBe(false);
    });
  });
});
