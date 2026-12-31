import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { FinanceCollectionCapabilityGuard } from '../finance-collection/finance-collection-capability.guard';
import type { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { FinanceFeeReplacementsController } from './finance-fee-replacements.controller';

describe('FR-019.b BP-FEE-POLICY-DRAFT-001 fee replacement routes', () => {
  const organizationsWith = jest.fn().mockResolvedValue(['school']);
  const guard = new FinanceCollectionCapabilityGuard(new Reflector(), {
    organizationsWith,
  } as unknown as FinanceCollectionCapabilityService);
  const context = (handler: object, user: object) =>
    ({
      getHandler: () => handler,
      getClass: () => FinanceFeeReplacementsController,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;
  const handlers = [
    // eslint-disable-next-line @typescript-eslint/unbound-method
    FinanceFeeReplacementsController.prototype.record,
    // eslint-disable-next-line @typescript-eslint/unbound-method
    FinanceFeeReplacementsController.prototype.refusals,
  ];
  const user = { sub: 'person', tenant_id: 'tenant' };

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
});
