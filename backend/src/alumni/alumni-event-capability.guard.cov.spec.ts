import 'reflect-metadata';
import {
  ForbiddenException,
  NotFoundException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ALUMNI_EVENT_CAPABILITY_REQUIRED,
  AlumniEventCapabilityGuard,
  AlumniEventDenyAsNotFound,
  DenyAllAlumniEventGrantSource,
  RequiresAlumniEventCapability,
} from './alumni-event-capability.guard';

class Routes {
  @RequiresAlumniEventCapability(
    'alumni.event.operate' as never,
    'alumni.event.publish' as never,
  )
  operate() {}
  @RequiresAlumniEventCapability('alumni.event.operate' as never)
  @AlumniEventDenyAsNotFound()
  basis() {}
  undeclared() {}
}

const ctx = (
  handler: () => void,
  user: Record<string, unknown> | undefined,
  req: Record<string, unknown> = {},
) => {
  const request = { user, ...req };
  return {
    request,
    context: {
      getHandler: () => handler,
      getClass: () => Routes,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext,
  };
};
const guardWith = (held: Record<string, string[]>) => {
  const schoolsHolding = jest.fn(
    async ({ capability }: { capability: string }) => held[capability] ?? [],
  );
  return {
    guard: new AlumniEventCapabilityGuard(new Reflector(), { schoolsHolding }),
    schoolsHolding,
  };
};

describe('DenyAllAlumniEventGrantSource', () => {
  it('grants no school to anyone', async () => {
    expect(await new DenyAllAlumniEventGrantSource().schoolsHolding()).toEqual(
      [],
    );
  });
});

describe('AlumniEventCapabilityGuard', () => {
  it('refuses a route with no declared capability without consulting grants', async () => {
    const { guard, schoolsHolding } = guardWith({});
    const { context } = ctx(Routes.prototype.undeclared, {
      tenant_id: 't1',
      sub: 'u1',
    });
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: ALUMNI_EVENT_CAPABILITY_REQUIRED },
    });
    expect(schoolsHolding).not.toHaveBeenCalled();
  });

  it('refuses a caller without tenant or principal identity', async () => {
    const { guard } = guardWith({ 'alumni.event.operate': ['o1'] });
    await expect(
      guard.canActivate(ctx(Routes.prototype.operate, undefined).context),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      guard.canActivate(
        ctx(Routes.prototype.operate, { tenant_id: 't1' }).context,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('answers 404 rather than 403 for a restricted-partition read with no grant', async () => {
    const { guard } = guardWith({});
    const { context } = ctx(Routes.prototype.basis, {
      tenant_id: 't1',
      sub: 'u1',
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: 'ALUMNI.EVENT.NOT_FOUND' },
    });
  });

  it('denies 403 when no capability is held at any school', async () => {
    const { guard } = guardWith({});
    await expect(
      guard.canActivate(
        ctx(Routes.prototype.operate, { tenant_id: 't1', sub: 'u1' }).context,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('scopes the request to the union of leaf schools holding any declared capability, never tenant-wide', async () => {
    const { guard, schoolsHolding } = guardWith({
      'alumni.event.operate': ['o1', 'o2'],
      'alumni.event.publish': ['o2', 'o3'],
    });
    const { context, request } = ctx(Routes.prototype.operate, {
      tenant_id: 't1',
      userId: 'u9',
    });
    expect(await guard.canActivate(context)).toBe(true);
    expect(request).toMatchObject({
      organizationScope: {
        tenantWide: false,
        organizationIds: ['o1', 'o2', 'o3'],
      },
    });
    expect(schoolsHolding).toHaveBeenCalledWith({
      tenantId: 't1',
      principalId: 'u9',
      capability: 'alumni.event.operate',
    });
  });
});
