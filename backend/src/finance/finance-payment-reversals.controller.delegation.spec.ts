import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinancePaymentReversalsController } from './finance-payment-reversals.controller';
import type { PaymentReversalService } from './payment-reversal.service';

const TENANT = 'tenant-1';
const PAYMENT = '11111111-1111-4111-8111-111111111111';
const REVERSAL = '22222222-2222-4222-8222-222222222222';
const SCOPE = { organizationIds: ['org-1'] };

function request(tenantId: string | null = TENANT): RoleScopedRequest {
  return {
    user: { tenant_id: tenantId, sub: 'user-1' },
    organizationScope: SCOPE,
  } as unknown as RoleScopedRequest;
}

describe('FinancePaymentReversalsController', () => {
  let service: {
    request: jest.Mock;
    approve: jest.Mock;
    reject: jest.Mock;
  };
  let controller: FinancePaymentReversalsController;

  beforeEach(() => {
    service = {
      request: jest
        .fn()
        .mockResolvedValue({ id: REVERSAL, status: 'requested' }),
      approve: jest.fn().mockResolvedValue({ id: REVERSAL, status: 'applied' }),
      reject: jest.fn().mockResolvedValue({ id: REVERSAL, status: 'rejected' }),
    };
    controller = new FinancePaymentReversalsController(
      service as unknown as PaymentReversalService,
    );
  });

  describe('requestReversal', () => {
    const key = `reversal:${PAYMENT}:token_12345`;

    it('forwards the tenant, payment, actor, validated key, trimmed reason and scope', async () => {
      await expect(
        controller.requestReversal(request(), PAYMENT, key, {
          reason: '  duplicate entry  ',
        }),
      ).resolves.toEqual({ id: REVERSAL, status: 'requested' });
      expect(service.request).toHaveBeenCalledWith(
        TENANT,
        PAYMENT,
        'user-1',
        key,
        'duplicate entry',
        SCOPE,
      );
    });

    it('rejects a key bound to another payment before reaching the service', async () => {
      const other = 'reversal:33333333-3333-4333-8333-333333333333:token_12345';
      await expect(
        controller.requestReversal(request(), PAYMENT, other, { reason: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(service.request).not.toHaveBeenCalled();
    });

    it('fails closed without a tenant', async () => {
      await expect(
        controller.requestReversal(request(null), PAYMENT, key, {
          reason: 'x',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(service.request).not.toHaveBeenCalled();
    });
  });

  describe('approveReversal', () => {
    it('forwards the note, or null when absent', async () => {
      await controller.approveReversal(request(), REVERSAL, { note: 'ok' });
      await controller.approveReversal(request(), REVERSAL, {});
      expect(service.approve).toHaveBeenNthCalledWith(
        1,
        TENANT,
        REVERSAL,
        'user-1',
        'ok',
        SCOPE,
      );
      expect(service.approve).toHaveBeenNthCalledWith(
        2,
        TENANT,
        REVERSAL,
        'user-1',
        null,
        SCOPE,
      );
    });

    it('fails closed without a tenant', async () => {
      await expect(
        controller.approveReversal(request(null), REVERSAL, {}),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(service.approve).not.toHaveBeenCalled();
    });
  });

  describe('rejectReversal', () => {
    it('forwards the trimmed note', async () => {
      await expect(
        controller.rejectReversal(request(), REVERSAL, {
          note: '  not a duplicate ',
        }),
      ).resolves.toEqual({ id: REVERSAL, status: 'rejected' });
      expect(service.reject).toHaveBeenCalledWith(
        TENANT,
        REVERSAL,
        'user-1',
        'not a duplicate',
        SCOPE,
      );
    });

    it('fails closed without a tenant', async () => {
      await expect(
        controller.rejectReversal(request(null), REVERSAL, { note: 'x' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(service.reject).not.toHaveBeenCalled();
    });
  });
});
