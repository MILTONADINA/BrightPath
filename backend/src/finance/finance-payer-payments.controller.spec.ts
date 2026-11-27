import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { FinancePayerPaymentsController } from './finance-payer-payments.controller';

describe('FinancePayerPaymentsController', () => {
  it('forwards the exact route-authorizing roles for status and receipt', async () => {
    const service = {
      status: jest.fn().mockResolvedValue({ status: 'pending' }),
      receipt: jest.fn().mockResolvedValue({ url: 'data:pdf' }),
    };
    const controller = new FinancePayerPaymentsController(service as any);
    const request = {
      user: { sub: 'parent-1' },
      authorizedRoles: ['parent'],
    } as any;
    await controller.status(request, 'payment-1');
    await controller.receipt(request, 'payment-1');
    expect(service.status).toHaveBeenCalledWith('parent-1', 'payment-1', [
      'parent',
    ]);
    expect(service.receipt).toHaveBeenCalledWith('parent-1', 'payment-1', [
      'parent',
    ]);
  });

  it('declares both first-party payer roles on both routes', () => {
    for (const method of ['status', 'receipt'] as const) {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        FinancePayerPaymentsController.prototype[method],
      ) as string[];
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.PARENT, UserRole.STUDENT]),
      );
    }
  });
});
