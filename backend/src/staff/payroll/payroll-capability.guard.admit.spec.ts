import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  PayrollCapabilityGuard,
  type PayrollGrantSource,
} from './payroll-capability.guard';

// INV-SEC-003: the admitting path of the payroll capability guard, asserted on
// the guard's own result (the HTTP admission proof lives in
// payroll-capabilities.spec.ts).
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';

function contextFor(
  user: object | undefined,
  request: Record<string, unknown> = {},
) {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => Object.assign(request, { user }),
    }),
  } as unknown as ExecutionContext;
}

function guardHolding(schools: string[]) {
  const reflector = {
    getAllAndOverride: () => ['payroll.prepare'],
  } as unknown as Reflector;
  const grants: PayrollGrantSource = {
    schoolsHolding: jest.fn().mockResolvedValue(schools),
    capabilitiesAt: jest.fn().mockResolvedValue([]),
  } as never;
  return new PayrollCapabilityGuard(reflector, grants);
}

describe('PayrollCapabilityGuard admission', () => {
  it('admits the holder of the required capability and scopes the request to the granted schools', async () => {
    const request: Record<string, unknown> = {};
    const guard = guardHolding([SCHOOL]);
    await expect(
      guard.canActivate(
        contextFor({ sub: 'prep-1', tenant_id: TENANT }, request),
      ),
    ).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
  });

  it('refuses the same principal when no school holds the capability', async () => {
    const guard = guardHolding([]);
    await expect(
      guard.canActivate(contextFor({ sub: 'prep-1', tenant_id: TENANT })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
