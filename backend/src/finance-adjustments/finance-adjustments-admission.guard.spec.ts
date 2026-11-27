import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { FinanceAdjustmentsAdmissionGuard } from './finance-adjustments-admission.guard';
import {
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
} from './finance-adjustments.catalogue';

jest.mock('./finance-adjustments.catalogue', () => ({
  findFinanceAdjustmentsOperation: jest.fn(),
  isFinanceAdjustmentsOperationAdmitted: jest.fn(),
}));
jest.mock('./finance-legacy-writers.inventory', () => ({
  legacyFinanceWritersDisposed: jest.fn(() => true),
}));
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  schoolCapabilityGrants: jest.fn(),
  grantSchools: jest.fn((g: Array<{ school: string }>) =>
    g.map((x) => x.school),
  ),
}));
jest.mock('../auth/role-grants/role-grant-module-adapters', () => ({
  FINANCE_ADJUSTMENTS_LIST_A: { 'op.write': ['cap.a', 'cap.b'], 'op.none': [] },
}));

const find = findFinanceAdjustmentsOperation as jest.Mock;
const admitted = isFinanceAdjustmentsOperationAdmitted as jest.Mock;
const grants = schoolCapabilityGrants as jest.Mock;

const ctxOf = (req: Record<string, unknown>) =>
  ({
    getHandler: () => 'h',
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

describe('FinanceAdjustmentsAdmissionGuard', () => {
  const prisma = {};
  let opId: string | undefined;
  const reflector = { get: jest.fn(() => opId) } as unknown as Reflector;
  const guard = new FinanceAdjustmentsAdmissionGuard(
    reflector,
    prisma as never,
  );
  const warn = jest
    .spyOn((guard as never as { logger: { warn: () => void } }).logger, 'warn')
    .mockImplementation(() => undefined);
  const code = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      return ((e as DomainException).getResponse() as { code: string }).code;
    }
    return 'no-throw';
  };

  beforeEach(() => {
    jest.clearAllMocks();
    opId = 'op.write';
    find.mockImplementation((id: string) => ({ id }));
    admitted.mockReturnValue(true);
    grants.mockResolvedValue([{ school: 'leaf-1' }]);
  });

  it('answers the single disabled code for an unbound or unadmitted operation', async () => {
    opId = undefined;
    expect(await code(guard.canActivate(ctxOf({})))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    opId = 'op.write';
    admitted.mockReturnValue(false);
    expect(await code(guard.canActivate(ctxOf({})))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    find.mockReturnValue(undefined);
    expect(await code(guard.canActivate(ctxOf({})))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(grants).not.toHaveBeenCalled();
    expect(JSON.parse(warn.mock.calls[0][0] as unknown as string)).toEqual({
      event: 'finance.access.denied',
      operationId: 'unbound',
      reason: 'not_admitted',
    });
  });

  it('denies impersonated requests without reading grants', async () => {
    const req = { user: { sub: 'u', tenant_id: 't', actorSub: 'admin' } };
    expect(await code(guard.canActivate(ctxOf(req)))).toBe(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    expect(
      await code(
        guard.canActivate(
          ctxOf({
            user: { sub: 'u', tenant_id: 't', impersonationSessionId: 's' },
          }),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_CAPABILITY_DENIED);
    expect(grants).not.toHaveBeenCalled();
    expect(warn.mock.calls[0][0]).toContain('impersonation');
  });

  it('denies a request without actor or tenant', async () => {
    expect(await code(guard.canActivate(ctxOf({ user: { sub: 'u' } })))).toBe(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    expect(await code(guard.canActivate(ctxOf({})))).toBe(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    expect(warn.mock.calls[0][0]).toContain('no_principal');
  });

  it('denies when the operation has no list A capability, or the leaf is missing/ambiguous', async () => {
    opId = 'op.none';
    const user = { sub: 'u', tenant_id: 't' };
    expect(await code(guard.canActivate(ctxOf({ user })))).toBe(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    expect(grants).not.toHaveBeenCalled();
    opId = 'op.write';
    grants.mockResolvedValue([]);
    expect(await code(guard.canActivate(ctxOf({ user })))).toBe(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    grants.mockResolvedValue([{ school: 'a' }, { school: 'b' }]);
    expect(await code(guard.canActivate(ctxOf({ user })))).toBe(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
    );
    expect(warn.mock.calls.at(-1)?.[0]).toContain('capability_missing');
  });

  it('log lines carry only operation id and reason, never tenant or actor', async () => {
    grants.mockResolvedValue([]);
    await code(
      guard.canActivate(
        ctxOf({ user: { sub: 'actor-secret', tenant_id: 'tenant-secret' } }),
      ),
    );
    const line = warn.mock.calls[0][0] as unknown as string;
    expect(line).not.toContain('actor-secret');
    expect(line).not.toContain('tenant-secret');
  });

  it('admits with a server-derived principal scoped to the single leaf', async () => {
    const req: Record<string, unknown> = {
      user: { sub: 'u1', tenant_id: 't1' },
    };
    await expect(guard.canActivate(ctxOf(req))).resolves.toBe(true);
    expect(grants).toHaveBeenCalledWith(prisma, {
      tenantId: 't1',
      principalId: 'u1',
      capabilities: ['cap.a', 'cap.b'],
    });
    expect(req.financeAdjustmentsPrincipal).toEqual({
      tenantId: 't1',
      organizationId: 'leaf-1',
      actorId: 'u1',
      operationId: 'op.write',
    });
  });
});
