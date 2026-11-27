import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments-admission.guard';
import {
  FINANCE_ADJUSTMENTS_OPERATIONS,
  isFinanceAdjustmentsOperationAdmitted,
} from '../finance-adjustments.catalogue';
import { prismaMock, TENANT } from './row-fixtures';

describe('FR-005 no reachable success path without an approved release profile', () => {
  it('ships every operation DISABLED', () => {
    expect(
      FINANCE_ADJUSTMENTS_OPERATIONS.every((o) => o.release === 'DISABLED'),
    ).toBe(true);
  });

  it('never admits an operation even when legacy writers are disposed', () => {
    expect(Array.from(FINANCE_ADJUSTMENTS_OPERATIONS).length).toBeGreaterThan(
      0,
    );
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS) {
      expect(isFinanceAdjustmentsOperationAdmitted(op, true)).toBe(false);
    }
  });

  it('answers RELEASE.OPERATION.DISABLED before any domain read', async () => {
    const prisma = prismaMock();
    const reflector = {
      get: jest.fn().mockReturnValue('finance.correction.prepare'),
    } as unknown as Reflector;
    const guard = new FinanceAdjustmentsAdmissionGuard(
      reflector,
      prisma as never,
    );
    const context = {
      getHandler: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: 'u', tenant_id: TENANT } }),
      }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('denies an unbound handler the same way', async () => {
    const reflector = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const guard = new FinanceAdjustmentsAdmissionGuard(
      reflector,
      prismaMock() as never,
    );
    const context = {
      getHandler: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({}) }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 404,
    });
  });
});
