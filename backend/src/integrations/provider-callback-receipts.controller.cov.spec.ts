import { BadRequestException } from '@nestjs/common';
import { ProviderCallbackReceiptsController } from './provider-callback-receipts.controller';

const scope = { tenantWide: false, organizationIds: ['school-1'] };
const req = {
  user: { sub: 'user-1', tenant_id: 'tenant-1' },
  organizationScope: scope,
} as never;

describe('ProviderCallbackReceiptsController', () => {
  const svc = { getReceipt: jest.fn(), reconcile: jest.fn() };
  const ctrl = new ProviderCallbackReceiptsController(svc as never);
  beforeEach(() => jest.resetAllMocks());

  it('get reads a receipt scoped to the JWT tenant and the admitted schools', async () => {
    svc.getReceipt.mockResolvedValue({ id: 'r1' });
    await expect(ctrl.get({ id: 'r1' } as never, req)).resolves.toEqual({
      id: 'r1',
    });
    expect(svc.getReceipt).toHaveBeenCalledWith('tenant-1', scope, 'r1');
  });

  it('reconcile rejects when neither idempotency header is present', () => {
    expect(() =>
      ctrl.reconcile(
        { id: 'r1' } as never,
        {} as never,
        undefined,
        undefined,
        req,
      ),
    ).toThrow(BadRequestException);
    expect(svc.reconcile).not.toHaveBeenCalled();
  });

  it.each([
    ['k1', undefined],
    [undefined, 'legacy'],
  ])(
    'reconcile accepts idempotency header %s / legacy %s',
    async (key, legacy) => {
      svc.reconcile.mockResolvedValue({ ok: 1 });
      const dto = { outcome: 'x' } as never;
      await expect(
        ctrl.reconcile({ id: 'r1' } as never, dto, key, legacy, req),
      ).resolves.toEqual({ ok: 1 });
      expect(svc.reconcile).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        'r1',
        dto,
        scope,
        null,
      );
    },
  );
});
