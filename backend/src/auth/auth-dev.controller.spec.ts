import { ForbiddenException } from '@nestjs/common';
import { AuthDevController } from './auth-dev.controller';

/**
 * INV-TENANCY-012: a caller without a tenant claim is refused before any role
 * row is written. A NULL-tenant user_roles row is a global grant.
 */
describe('AuthDevController.devAssignRole tenant requirement (INV-TENANCY-012)', () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
  });

  it('a caller without a tenant claim gets no role row written', async () => {
    process.env.NODE_ENV = 'test';
    const prisma = {
      $queryRaw: jest.fn(async () => []),
      $executeRaw: jest.fn(async () => 1),
    };
    const ctrl = new AuthDevController(prisma as never);
    await expect(
      ctrl.devAssignRole({ user: { sub: 'user-1' } } as never, {} as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('a caller with a tenant claim gets its role row written under that tenant', async () => {
    process.env.NODE_ENV = 'test';
    const prisma = {
      $queryRaw: jest.fn(async () => []),
      $executeRaw: jest.fn(async () => 1),
    };
    const ctrl = new AuthDevController(prisma as never);
    const out = await ctrl.devAssignRole(
      { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as never,
      {} as never,
    );
    expect(out).toEqual(
      expect.objectContaining({ success: true, roles: ['admin'] }),
    );
    expect(prisma.$executeRaw.mock.calls[0]).toContain('tenant-1');
  });
});
