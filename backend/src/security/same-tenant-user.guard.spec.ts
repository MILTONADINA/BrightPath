import { NotFoundException } from '@nestjs/common';
import { ExecutionContext } from '@nestjs/common';
import { SameTenantUserGuard } from './same-tenant-user.guard';

function ctx(req: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

describe('SameTenantUserGuard', () => {
  let prisma: { profiles: { findFirst: jest.Mock } };
  let guard: SameTenantUserGuard;

  beforeEach(() => {
    prisma = { profiles: { findFirst: jest.fn() } };
    guard = new SameTenantUserGuard(prisma as never);
  });

  it('passes routes with no :userId param', async () => {
    const ok = await guard.canActivate(ctx({ params: {}, user: {} }));
    expect(ok).toBe(true);
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('allows a self-target in the caller tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValue({
      id: 'u1',
      organization_id: 'school-a',
    });
    const ok = await guard.canActivate(
      ctx({
        params: { userId: 'u1' },
        user: { sub: 'u1', tenant_id: 't1' },
      }),
    );
    expect(ok).toBe(true);
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'u1', tenant_id: 't1' },
      select: { id: true, organization_id: true },
    });
  });

  it('allows an administrative target only inside the authorizing school', async () => {
    prisma.profiles.findFirst.mockResolvedValue({
      id: 'u2',
      organization_id: 'school-a',
    });
    await expect(
      guard.canActivate(
        ctx({
          params: { userId: 'u2' },
          user: { sub: 'admin', tenant_id: 't1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        }),
      ),
    ).resolves.toBe(true);
  });

  it('404s a same-tenant sibling-school target', async () => {
    prisma.profiles.findFirst.mockResolvedValue({
      id: 'u2',
      organization_id: 'school-b',
    });
    await expect(
      guard.canActivate(
        ctx({
          params: { userId: 'u2' },
          user: { sub: 'admin', tenant_id: 't1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s when the target user is in another tenant (no existence leak)', async () => {
    prisma.profiles.findFirst.mockResolvedValue(null);
    await expect(
      guard.canActivate(
        ctx({ params: { userId: 'victim' }, user: { tenant_id: 'attacker' } }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s when the caller has no tenant', async () => {
    await expect(
      guard.canActivate(ctx({ params: { userId: 'u1' }, user: {} })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });
});
