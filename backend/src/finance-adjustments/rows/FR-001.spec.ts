import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments-admission.guard';
import { FINANCE_ADJUSTMENTS_GRANTS } from '../../common/capabilities/finance-adjustments.capabilities';
import { leafWhere } from '../finance-adjustments-scope.helper';
import { FinanceSettlementsService } from '../finance-settlements.service';
import {
  prismaMock,
  principal,
  SCHOOL,
  SETTLEMENT,
  TENANT,
} from './row-fixtures';

function ctx(user: unknown): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => Object,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('FR-001 server-derived scope, non-leaking denial, redacted denial log', () => {
  it('derives tenant and leaf predicates only from the principal', () => {
    expect(leafWhere(principal())).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('answers a uniform 404 for an id outside the leaf school', async () => {
    const prisma = prismaMock();
    const svc = new FinanceSettlementsService(prisma as never);
    await expect(svc.get(principal(), SETTLEMENT)).rejects.toMatchObject({
      status: 404,
    });
    expect(prisma.ledger_settlements.findFirst).toHaveBeenCalledWith({
      where: { id: SETTLEMENT, tenant_id: TENANT, organization_id: SCHOOL },
    });
  });

  it('grants no capability to any role while OWNER-GRANT-001 is undecided', () => {
    expect(Object.keys(FINANCE_ADJUSTMENTS_GRANTS)).toHaveLength(0);
  });

  it('logs denials with operation and reason only, never ids or payload', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const reflector = {
      get: jest.fn().mockReturnValue('finance.settlement.record_manual'),
    } as unknown as Reflector;
    const guard = new FinanceAdjustmentsAdmissionGuard(
      reflector,
      prismaMock() as never,
    );
    await expect(
      guard.canActivate(ctx({ sub: 'secret-actor', tenant_id: TENANT })),
    ).rejects.toMatchObject({ status: 404 });
    const logged = String(warn.mock.calls[0][0]);
    expect(logged).toContain('finance.access.denied');
    expect(logged).not.toContain(TENANT);
    expect(logged).not.toContain('secret-actor');
    warn.mockRestore();
  });
});
