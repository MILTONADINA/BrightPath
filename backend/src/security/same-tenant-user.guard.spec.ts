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

  it('allows when the target user is in the caller tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
    const ok = await guard.canActivate(
      ctx({ params: { userId: 'u1' }, user: { tenant_id: 't1' } }),
    );
    expect(ok).toBe(true);
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'u1', tenant_id: 't1' },
      select: { id: true },
    });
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
