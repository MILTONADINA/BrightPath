import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { FinanceCollectionCapabilityGuard } from '../finance-collection/finance-collection-capability.guard';
import type { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  ACTOR,
  principal,
  TENANT,
} from './ledger-settled-invoice.SEC-045-046.spec-helper';
import { FinanceFeeReplacementsController } from './finance-fee-replacements.controller';

describe('FR-019.b BP-FEE-POLICY-DRAFT-001 fee replacement routes', () => {
  const organizationsWith = jest.fn().mockResolvedValue(['school']);
  const guard = new FinanceCollectionCapabilityGuard(new Reflector(), {
    organizationsWith,
  } as unknown as FinanceCollectionCapabilityService);
  const context = (handler: object, user: object, proven = true) => {
    const request = { user };
    const snapshot = principal();
    attachSnapshot(request, {
      ...snapshot,
      mfa: { ...snapshot.mfa, sessionProven: proven },
    });
    return {
      getHandler: () => handler,
      getClass: () => FinanceFeeReplacementsController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };
  const handlers = [
    FinanceFeeReplacementsController.prototype.record,

    FinanceFeeReplacementsController.prototype.refusals,
  ];
  const user = { sub: ACTOR, tenant_id: TENANT };

  it.each(handlers)(
    'admits the draft grant and refuses a support session before any grant is read',
    async (handler) => {
      await expect(guard.canActivate(context(handler, user))).resolves.toBe(
        true,
      );
      organizationsWith.mockClear();
      await expect(
        guard.canActivate(context(handler, { ...user, actorSub: 'support' })),
      ).rejects.toMatchObject({ status: 403 });
      expect(organizationsWith).not.toHaveBeenCalled();
    },
  );

  it('asks a current second factor for the record, not for the read', async () => {
    const [record, refusals] = handlers;
    await expect(
      guard.canActivate(context(record, user, false)),
    ).rejects.toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    await expect(
      guard.canActivate(context(refusals, user, false)),
    ).resolves.toBe(true);
  });
});
