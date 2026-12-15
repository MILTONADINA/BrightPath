import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { assertProvisioningOperator } from './tenant-provisioning-operator.helper';
import { TenantProvisioningOperatorGuard } from './tenant-provisioning-operator.guard';

jest.mock('./tenant-provisioning-operator.helper', () => ({
  assertProvisioningOperator: jest.fn(),
}));

const assertOperator = jest.mocked(assertProvisioningOperator);
const OPERATOR = '7d0c6f3e-1b2a-4c5d-8e9f-0a1b2c3d4e5f';
const prisma = asPrisma({});

function run(user: Record<string, string | null>): Promise<boolean> {
  const guard = new TenantProvisioningOperatorGuard(prisma);
  return guard.canActivate(new ExecutionContextHost([{ user }]));
}

describe('INV-AUTHZ-173 TenantProvisioningOperatorGuard', () => {
  beforeEach(() => assertOperator.mockReset());

  it('admits a tenantless principal on the grant-store check alone (no role label is read)', async () => {
    assertOperator.mockResolvedValue(undefined);

    await expect(run({ sub: OPERATOR, tenant_id: null })).resolves.toBe(true);
    expect(assertOperator).toHaveBeenCalledTimes(1);
    expect(assertOperator).toHaveBeenCalledWith(
      prisma,
      OPERATOR,
      expect.any(Date),
    );
  });

  it('refuses when the grant store holds no live PLATFORM operator grant', async () => {
    assertOperator.mockRejectedValue(
      new DomainException(ErrorCode.ACCESS_AUTHORITY_DENIED, 'Not permitted'),
    );

    await expect(run({ sub: OPERATOR, tenant_id: null })).rejects.toMatchObject(
      {
        code: ErrorCode.ACCESS_AUTHORITY_DENIED,
      },
    );
  });

  it('refuses a tenant-bound principal before any grant read', async () => {
    await expect(
      run({ sub: OPERATOR, tenant_id: '0b6f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d' }),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_AUTHORITY_DENIED });
    expect(assertOperator).not.toHaveBeenCalled();
  });

  it('refuses an impersonated request before any grant read', async () => {
    await expect(
      run({ sub: OPERATOR, tenant_id: null, actorSub: 'support-actor' }),
    ).rejects.toThrow(
      'Role-grant authority is not available while impersonating.',
    );
    expect(assertOperator).not.toHaveBeenCalled();
  });
});
